param(
    [string]$SourceConnection = 'Server=(localdb)\MSSQLLocalDB;Database=CampusKeyDb;Integrated Security=True;TrustServerCertificate=True;Connect Timeout=30',
    [string]$TargetConnection = 'Server=.\SQLEXPRESS;Database=CampusKeyDb;Integrated Security=True;TrustServerCertificate=True;Connect Timeout=30',
    [switch]$ClearTargetData
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Data

function Open-Connection([string]$connectionString) {
    $connection = New-Object System.Data.SqlClient.SqlConnection $connectionString
    $connection.Open()
    return $connection
}

function Get-TableNames([System.Data.SqlClient.SqlConnection]$connection) {
    $command = $connection.CreateCommand()
    $command.CommandText = @"
SELECT s.name + '.' + t.name
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
WHERE t.is_ms_shipped = 0
ORDER BY t.name;
"@
    $tables = New-Object System.Collections.Generic.List[string]
    $reader = $command.ExecuteReader()
    try {
        while ($reader.Read()) { $tables.Add($reader.GetString(0)) }
    }
    finally { $reader.Close() }
    return $tables
}

function Get-CopyColumns([System.Data.SqlClient.SqlConnection]$connection, [string]$table) {
    $command = $connection.CreateCommand()
    $command.CommandText = @"
SELECT c.name
FROM sys.columns c
JOIN sys.types ty ON ty.user_type_id = c.user_type_id
WHERE c.object_id = OBJECT_ID(@table)
  AND c.is_computed = 0
  AND c.generated_always_type = 0
  AND ty.name NOT IN ('timestamp', 'rowversion')
ORDER BY c.column_id;
"@
    [void]$command.Parameters.AddWithValue('@table', $table)
    $columns = New-Object System.Collections.Generic.List[string]
    $reader = $command.ExecuteReader()
    try {
        while ($reader.Read()) { $columns.Add($reader.GetString(0)) }
    }
    finally { $reader.Close() }
    return $columns
}

function Invoke-Sql([System.Data.SqlClient.SqlConnection]$connection, [string]$sql, [int]$timeout = 300) {
    $command = $connection.CreateCommand()
    $command.CommandText = $sql
    $command.CommandTimeout = $timeout
    return $command.ExecuteNonQuery()
}

function Get-RowCount([System.Data.SqlClient.SqlConnection]$connection, [string]$table) {
    $command = $connection.CreateCommand()
    $command.CommandText = "SELECT COUNT_BIG(*) FROM $table;"
    return [long]$command.ExecuteScalar()
}

$source = Open-Connection $SourceConnection
$target = Open-Connection $TargetConnection

try {
    $tables = Get-TableNames $source
    Write-Host "Source tables: $($tables.Count)"

    $foreignKeysOff = @"
DECLARE @sql nvarchar(max) = N'';
SELECT @sql += N'ALTER TABLE ' + QUOTENAME(SCHEMA_NAME(t.schema_id)) + '.' + QUOTENAME(t.name) + N' NOCHECK CONSTRAINT ALL;' + CHAR(10)
FROM sys.tables t
WHERE t.is_ms_shipped = 0;
EXEC sp_executesql @sql;
"@
    Invoke-Sql $target $foreignKeysOff | Out-Null

    if ($ClearTargetData) {
        Write-Host 'Clearing target tables...'
        foreach ($table in $tables) {
            if ($table -eq 'dbo.__EFMigrationsHistory') { continue }
            Invoke-Sql $target "DELETE FROM $table;" | Out-Null
        }
    }

    $transaction = $target.BeginTransaction()
    $copied = 0
    try {
        foreach ($table in $tables) {
            # The migration history already exists on the target from EF migrations.
            if ($table -eq 'dbo.__EFMigrationsHistory') { continue }

            $columns = Get-CopyColumns $source $table
            if ($columns.Count -eq 0) { continue }

            $columnList = ($columns | ForEach-Object { "[$_]" }) -join ', '
            $select = $source.CreateCommand()
            $select.CommandText = "SELECT $columnList FROM $table;"
            $select.CommandTimeout = 300
            $reader = $select.ExecuteReader()

            $bulkOptions = [System.Data.SqlClient.SqlBulkCopyOptions]::KeepIdentity
            $bulk = New-Object System.Data.SqlClient.SqlBulkCopy($target, $bulkOptions, $transaction)
            $bulk.DestinationTableName = $table
            $bulk.BulkCopyTimeout = 300
            try {
                foreach ($column in $columns) {
                    [void]$bulk.ColumnMappings.Add($column, $column)
                }
                $bulk.WriteToServer($reader)
            }
            finally {
                $bulk.Close()
                $reader.Close()
            }
            $copied++
        }
        $transaction.Commit()
    }
    catch {
        $transaction.Rollback()
        throw
    }
    Write-Host "Copied $copied tables."

    $foreignKeysOn = @"
DECLARE @sql nvarchar(max) = N'';
SELECT @sql += N'ALTER TABLE ' + QUOTENAME(SCHEMA_NAME(t.schema_id)) + '.' + QUOTENAME(t.name) + N' WITH CHECK CHECK CONSTRAINT ALL;' + CHAR(10)
FROM sys.tables t
WHERE t.is_ms_shipped = 0;
EXEC sp_executesql @sql;
"@
    Invoke-Sql $target $foreignKeysOn | Out-Null
    Write-Host 'Foreign keys re-enabled with validation.'

    $failures = 0
    foreach ($table in $tables) {
        $sourceCount = Get-RowCount $source $table
        $targetCount = Get-RowCount $target $table
        if ($sourceCount -ne $targetCount) {
            $failures++
            Write-Host "MISMATCH $table source=$sourceCount target=$targetCount" -ForegroundColor Red
        }
    }
    if ($failures -eq 0) {
        Write-Host 'Row counts match for every table.' -ForegroundColor Green
    }

    $constraintCommand = $target.CreateCommand()
    $constraintCommand.CommandText = 'DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS;'
    $constraintCommand.CommandTimeout = 300
    $constraintReader = $constraintCommand.ExecuteReader()
    $violations = 0
    try {
        while ($constraintReader.Read()) {
            $violations++
            Write-Host ("CONSTRAINT VIOLATION: {0} {1} {2}" -f $constraintReader[0], $constraintReader[1], $constraintReader[2]) -ForegroundColor Red
        }
    }
    finally { $constraintReader.Close() }
    if ($violations -eq 0) {
        Write-Host 'All foreign key and check constraints are valid.' -ForegroundColor Green
    }

    if ($failures -gt 0 -or $violations -gt 0) { exit 1 }
}
finally {
    $source.Close()
    $target.Close()
}

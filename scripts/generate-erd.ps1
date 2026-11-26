param(
    [string]$ConnectionString = 'Server=.\SQLEXPRESS;Database=CampusKeyDb;Integrated Security=True;TrustServerCertificate=True;',
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\docs')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Data

$connection = New-Object System.Data.SqlClient.SqlConnection $ConnectionString
$connection.Open()

function Invoke-Query([string]$sql) {
    $command = $connection.CreateCommand()
    $command.CommandText = $sql
    $command.CommandTimeout = 120
    $table = New-Object System.Data.DataTable
    $table.Load($command.ExecuteReader())
    return ,$table
}

function Format-Type($dataType, $maxLength, $precision, $scale) {
    switch ($dataType) {
        { $_ -in @('nvarchar', 'nchar') } {
            if ($maxLength -eq -1) { return "$dataType(max)" }
            return "$dataType($([int]$maxLength / 2))"
        }
        { $_ -in @('varchar', 'char', 'varbinary', 'binary') } {
            if ($maxLength -eq -1) { return "$dataType(max)" }
            return "$dataType($maxLength)"
        }
        { $_ -in @('decimal', 'numeric') } {
            return "$dataType($precision,$scale)"
        }
        default { return $dataType }
    }
}

$tables = Invoke-Query @"
SELECT t.name AS TableName
FROM sys.tables t
WHERE t.is_ms_shipped = 0 AND t.name <> '__EFMigrationsHistory'
ORDER BY t.name;
"@

$columns = Invoke-Query @"
SELECT t.name AS TableName, c.name AS ColumnName, ty.name AS DataType,
       c.max_length AS MaxLength, c.precision AS Precision, c.scale AS Scale,
       c.is_nullable AS IsNullable
FROM sys.tables t
JOIN sys.columns c ON c.object_id = t.object_id
JOIN sys.types ty ON ty.user_type_id = c.user_type_id
WHERE t.is_ms_shipped = 0 AND t.name <> '__EFMigrationsHistory'
ORDER BY t.name, c.column_id;
"@

$primaryKeys = Invoke-Query @"
SELECT t.name AS TableName, c.name AS ColumnName
FROM sys.tables t
JOIN sys.indexes i ON i.object_id = t.object_id AND i.is_primary_key = 1
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id;
"@

$uniqueColumns = Invoke-Query @"
SELECT t.name AS TableName, c.name AS ColumnName
FROM sys.tables t
JOIN sys.indexes i ON i.object_id = t.object_id AND i.is_unique = 1 AND i.is_primary_key = 0
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE (SELECT COUNT(*) FROM sys.index_columns ic2
       WHERE ic2.object_id = i.object_id AND ic2.index_id = i.index_id) = 1;
"@

$foreignKeys = Invoke-Query @"
SELECT OBJECT_NAME(fk.parent_object_id) AS ChildTable,
       COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS ChildColumn,
       OBJECT_NAME(fk.referenced_object_id) AS ParentTable,
       COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ParentColumn
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id = fk.object_id
ORDER BY ChildTable, ChildColumn;
"@

$pkSet = @{}
foreach ($row in $primaryKeys.Rows) { $pkSet["$($row['TableName']).$($row['ColumnName'])"] = $true }
$uniqueSet = @{}
foreach ($row in $uniqueColumns.Rows) { $uniqueSet["$($row['TableName']).$($row['ColumnName'])"] = $true }

$dbml = New-Object System.Text.StringBuilder
[void]$dbml.AppendLine('// CampusKey implemented schema, generated from SQL Server (CampusKeyDb).')
[void]$dbml.AppendLine('// Paste this file into https://dbdiagram.io to render and export the ERD.')
[void]$dbml.AppendLine('')

foreach ($table in $tables.Rows) {
    $tableName = $table['TableName']
    [void]$dbml.AppendLine("Table [$tableName] {")
    foreach ($column in ($columns.Rows | Where-Object { $_['TableName'] -eq $tableName })) {
        $columnName = $column['ColumnName']
        $type = Format-Type $column['DataType'] $column['MaxLength'] $column['Precision'] $column['Scale']
        $flags = @()
        if ($pkSet.ContainsKey("$tableName.$columnName")) { $flags += 'pk' }
        if ($uniqueSet.ContainsKey("$tableName.$columnName")) { $flags += 'unique' }
        if (-not [bool]$column['IsNullable']) { $flags += 'not null' }
        $suffix = if ($flags.Count -gt 0) { ' [' + ($flags -join ', ') + ']' } else { '' }
        [void]$dbml.AppendLine("  [$columnName] $type$suffix")
    }
    [void]$dbml.AppendLine('}')
    [void]$dbml.AppendLine('')
}

foreach ($fk in $foreignKeys.Rows) {
    [void]$dbml.AppendLine("Ref: [$($fk['ChildTable'])].[$($fk['ChildColumn'])] > [$($fk['ParentTable'])].[$($fk['ParentColumn'])]")
}

$mermaid = New-Object System.Text.StringBuilder
[void]$mermaid.AppendLine('# CampusKey - implemented ERD')
[void]$mermaid.AppendLine('')
[void]$mermaid.AppendLine('Generated from the SQL Server schema (`CampusKeyDb`). Every primary key is a `uniqueidentifier` (GUID).')
[void]$mermaid.AppendLine('')
[void]$mermaid.AppendLine('```mermaid')
[void]$mermaid.AppendLine('erDiagram')

foreach ($table in $tables.Rows) {
    $tableName = $table['TableName']
    [void]$mermaid.AppendLine("  $tableName {")
    foreach ($column in ($columns.Rows | Where-Object { $_['TableName'] -eq $tableName })) {
        $columnName = $column['ColumnName']
        $pk = if ($pkSet.ContainsKey("$tableName.$columnName")) { ' PK' } else { '' }
        $type = ($column['DataType'] -replace '[^A-Za-z0-9_]', '')
        [void]$mermaid.AppendLine("    $type $columnName$pk")
    }
    [void]$mermaid.AppendLine('  }')
}

foreach ($fk in $foreignKeys.Rows) {
    [void]$mermaid.AppendLine("  $($fk['ParentTable']) ||--o{ $($fk['ChildTable']) : `"$($fk['ChildColumn'])`"")
}
[void]$mermaid.AppendLine('```')

if (-not (Test-Path $OutputDirectory)) { New-Item -ItemType Directory -Path $OutputDirectory | Out-Null }
[IO.File]::WriteAllText((Join-Path $OutputDirectory 'ERD-IMPLEMENTED.dbml'), $dbml.ToString(), (New-Object System.Text.UTF8Encoding($false)))
[IO.File]::WriteAllText((Join-Path $OutputDirectory 'ERD-IMPLEMENTED.md'), $mermaid.ToString(), (New-Object System.Text.UTF8Encoding($false)))

$connection.Close()
Write-Host "Generated $($tables.Rows.Count) tables, $($foreignKeys.Rows.Count) relationships."

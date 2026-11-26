using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CampusKey.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBorrowOfferPhotoAndSchedule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PresetKey",
                table: "BorrowPosts",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ItemPhoto",
                table: "BorrowOffers",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AvailableFromUtc",
                table: "BorrowOffers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReturnDueUtc",
                table: "BorrowOffers",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PresetKey",
                table: "BorrowPosts");

            migrationBuilder.DropColumn(
                name: "ItemPhoto",
                table: "BorrowOffers");

            migrationBuilder.DropColumn(
                name: "AvailableFromUtc",
                table: "BorrowOffers");

            migrationBuilder.DropColumn(
                name: "ReturnDueUtc",
                table: "BorrowOffers");
        }
    }
}

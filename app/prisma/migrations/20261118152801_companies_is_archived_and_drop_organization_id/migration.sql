/*
  Warnings:

  - You are about to drop the column `organizationId` on the `FundingApplication` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "FundingApplication_organizationId_idx";

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "FundingApplication" DROP COLUMN "organizationId";

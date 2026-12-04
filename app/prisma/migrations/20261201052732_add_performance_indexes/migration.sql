-- CreateIndex
CREATE INDEX "Document_createdAt_idx" ON "Document"("createdAt");

-- CreateIndex
CREATE INDEX "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");

-- CreateIndex
CREATE INDEX "Enrollment_adminStatus_createdAt_idx" ON "Enrollment"("adminStatus", "createdAt");

-- CreateIndex
CREATE INDEX "FundingApplication_status_createdAt_idx" ON "FundingApplication"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_orderedAt_idx" ON "Order"("orderedAt");

-- CreateIndex
CREATE INDEX "QuestionnaireResponse_status_sentAt_idx" ON "QuestionnaireResponse"("status", "sentAt");

-- CreateIndex
CREATE INDEX "Task_type_status_idx" ON "Task"("type", "status");

-- CreateIndex
CREATE INDEX "TrainingSession_status_startDate_idx" ON "TrainingSession"("status", "startDate");

-- CreateIndex
CREATE INDEX "WebhookDelivery_createdAt_idx" ON "WebhookDelivery"("createdAt");

locals {
  alarm_actions = concat(
    [aws_sns_topic.operations.arn],
    sort(tolist(var.alert_routing.additional_alarm_action_arns))
  )
}

resource "aws_sns_topic" "operations" {
  name              = "${local.prefix}-operations"
  display_name      = "MarketSquare ${var.environment} alerts"
  kms_master_key_id = "alias/aws/sns"
}

resource "aws_sns_topic_subscription" "operations_email" {
  for_each = var.alert_routing.notification_emails

  topic_arn = aws_sns_topic.operations.arn
  protocol  = "email"
  endpoint  = each.value
}

output "cloudfront_domain_name" {
  description = "Point the storefront hostname at this distribution with an ALIAS or CNAME record."
  value       = aws_cloudfront_distribution.main.domain_name
}

output "load_balancer_dns_name" {
  description = "Origin only. The load balancer rejects requests that do not come from CloudFront."
  value       = aws_lb.main.dns_name
}

output "ecr_repository_urls" {
  value = { for name, repository in aws_ecr_repository.service : name => repository.repository_url }
}

output "rds_secret_arn" {
  value     = aws_db_instance.main.master_user_secret[0].secret_arn
  sensitive = true
}

output "application_secret_arn" {
  value     = aws_secretsmanager_secret.application.arn
  sensitive = true
}

output "operations_alarm_topic_arn" {
  description = "SNS topic used by CloudWatch alarms and external incident-management integrations."
  value       = aws_sns_topic.operations.arn
}

output "operations_dashboard_name" {
  description = "CloudWatch dashboard containing the first-response service and data-plane signals."
  value       = aws_cloudwatch_dashboard.operations.dashboard_name
}

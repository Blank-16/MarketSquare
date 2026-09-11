mock_provider "aws" {
  override_during = plan

  mock_data "aws_availability_zones" {
    defaults = {
      names    = ["us-east-1a", "us-east-1b"]
      zone_ids = ["use1-az1", "use1-az2"]
    }
  }

  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "123456789012"
      arn        = "arn:aws:iam::123456789012:user/terraform-test"
      user_id    = "terraform-test"
    }
  }

  mock_resource "aws_db_instance" {
    defaults = {
      master_user_secret = [{
        kms_key_id    = "arn:aws:kms:us-east-1:123456789012:key/test"
        secret_arn    = "arn:aws:secretsmanager:us-east-1:123456789012:secret:rds-test"
        secret_status = "active"
      }]
    }
  }

  mock_resource "aws_mq_broker" {
    defaults = {
      instances = [{
        console_url = "https://rabbitmq.example.com"
        endpoints   = ["amqps://rabbitmq.example.com:5671"]
        ip_address  = "10.40.20.10"
      }]
    }
  }
}

mock_provider "aws" {
  alias           = "edge"
  override_during = plan
}

mock_provider "random" {
  override_during = plan
}

variables {
  certificate_arn       = "arn:aws:acm:us-east-1:123456789012:certificate/test"
  edge_certificate_arn  = "arn:aws:acm:us-east-1:123456789012:certificate/edge-test"
  frontend_origin       = "https://shop.example.com"
  backend_image         = "123456789012.dkr.ecr.us-east-1.amazonaws.com/backend@sha256:test"
  frontend_image        = "123456789012.dkr.ecr.us-east-1.amazonaws.com/frontend@sha256:test"
  stripe_secret_key     = "sk_test_value"
  stripe_webhook_secret = "whsec_value"
  alert_routing = {
    notification_emails          = ["oncall@example.com"]
    additional_alarm_action_arns = ["arn:aws:sns:us-east-1:123456789012:incident-manager"]
    runbook_url                  = "https://docs.example.com/marketsquare/alerts"
  }
}

run "plans_actionable_monitoring" {
  command = plan

  providers = {
    aws      = aws
    aws.edge = aws.edge
  }

  assert {
    condition     = length(aws_sns_topic_subscription.operations_email) == 1
    error_message = "Every configured email must create an SNS subscription."
  }

  assert {
    condition     = length(local.alarm_actions) == 2
    error_message = "Alarms must route to the managed SNS topic and every additional action ARN."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.target_error_rate["backend_fast"].threshold == 5 &&
      aws_cloudwatch_metric_alarm.target_error_rate["backend_fast"].datapoints_to_alarm == 2
    )
    error_message = "The backend fast-burn alarm must retain its high-signal threshold and window."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.target_error_rate["backend_slow"].threshold == 1 &&
      aws_cloudwatch_metric_alarm.target_error_rate["backend_slow"].evaluation_periods == 6
    )
    error_message = "The backend slow-burn alarm must retain its sustained budget window."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.target_latency["backend"].threshold == 0.75
    error_message = "The backend latency alarm must match the documented p95 objective."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.rds_free_storage.threshold == 21474836480
    error_message = "The database storage alarm must fire before the initial volume is exhausted."
  }

  assert {
    condition     = aws_cloudwatch_dashboard.operations.dashboard_name == "marketsquare-production-operations"
    error_message = "The operations dashboard name must remain stable for runbook links."
  }

  assert {
    condition     = length(local.operations_dashboard_body.widgets) == 7
    error_message = "The operations dashboard must retain all first-response signal groups."
  }

  assert {
    condition = (
      local.operations_dashboard_body.widgets[1].properties.title == "Service 5xx response rate" &&
      length(local.operations_dashboard_body.widgets[1].properties.metrics) == 9
    )
    error_message = "The service dashboard must graph percentage rates for both targets and the load balancer."
  }
}

run "rejects_unrouted_alarms" {
  command = plan

  providers = {
    aws      = aws
    aws.edge = aws.edge
  }

  variables {
    alert_routing = {
      notification_emails          = []
      additional_alarm_action_arns = []
      runbook_url                  = "https://docs.example.com/marketsquare/alerts"
    }
  }

  expect_failures = [var.alert_routing]
}

run "rejects_invalid_action_arns" {
  command = plan

  providers = {
    aws      = aws
    aws.edge = aws.edge
  }

  variables {
    alert_routing = {
      notification_emails          = []
      additional_alarm_action_arns = ["incident-manager"]
      runbook_url                  = "https://docs.example.com/marketsquare/alerts"
    }
  }

  expect_failures = [var.alert_routing]
}

run "locks_origin_behind_cloudfront" {
  command = plan

  providers = {
    aws      = aws
    aws.edge = aws.edge
  }

  assert {
    condition     = aws_cloudfront_distribution.main.aliases == toset(["shop.example.com"])
    error_message = "CloudFront must serve the canonical storefront hostname."
  }

  assert {
    condition     = length(aws_security_group.alb.ingress) == 1
    error_message = "The load balancer must accept only CloudFront origin-facing traffic."
  }

  assert {
    condition     = aws_cloudfront_cache_policy.public_catalog.max_ttl == 300
    error_message = "Public catalog responses must have a bounded edge lifetime."
  }

  assert {
    condition     = aws_wafv2_web_acl.edge.scope == "CLOUDFRONT"
    error_message = "Per-client rate limiting must run at the edge where real client addresses are visible."
  }
}

locals {
  operations_dashboard_body = {
    start          = "-PT6H"
    periodOverride = "inherit"
    widgets = [
      {
        type   = "text"
        x      = 0
        y      = 0
        width  = 24
        height = 2
        properties = {
          markdown = "# MarketSquare ${var.environment}\nAvailability target: **99.9% over 28 days**. [Open the incident runbook](${var.alert_routing.runbook_url})."
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 2
        width  = 12
        height = 6
        properties = {
          title   = "Service 5xx response rate"
          region  = var.aws_region
          view    = "timeSeries"
          stacked = false
          period  = 60
          metrics = [
            [{ expression = "IF(backend_requests > 0, 100 * FILL(backend_errors, 0) / backend_requests, 0)", label = "backend", id = "backend_rate" }],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.backend.arn_suffix, { stat = "Sum", id = "backend_errors", visible = false }],
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.backend.arn_suffix, { stat = "Sum", id = "backend_requests", visible = false }],
            [{ expression = "IF(frontend_requests > 0, 100 * FILL(frontend_errors, 0) / frontend_requests, 0)", label = "frontend", id = "frontend_rate" }],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.frontend.arn_suffix, { stat = "Sum", id = "frontend_errors", visible = false }],
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.frontend.arn_suffix, { stat = "Sum", id = "frontend_requests", visible = false }],
            [{ expression = "IF(load_balancer_requests > 0, 100 * FILL(load_balancer_errors, 0) / load_balancer_requests, 0)", label = "load balancer", id = "load_balancer_rate" }],
            ["AWS/ApplicationELB", "HTTPCode_ELB_5XX_Count", "LoadBalancer", aws_lb.main.arn_suffix, { stat = "Sum", id = "load_balancer_errors", visible = false }],
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.main.arn_suffix, { stat = "Sum", id = "load_balancer_requests", visible = false }]
          ]
          yAxis = { left = { min = 0, label = "Percent" } }
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 2
        width  = 12
        height = 6
        properties = {
          title  = "Target response time"
          region = var.aws_region
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.backend.arn_suffix, { stat = "p95", label = "backend p95" }],
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.main.arn_suffix, "TargetGroup", aws_lb_target_group.frontend.arn_suffix, { stat = "p95", label = "frontend p95" }]
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 8
        width  = 12
        height = 6
        properties = {
          title  = "ECS service utilization"
          region = var.aws_region
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", aws_ecs_cluster.main.name, "ServiceName", aws_ecs_service.service["backend"].name, { stat = "Average", label = "backend CPU" }],
            [".", "MemoryUtilization", ".", ".", ".", ".", { stat = "Average", label = "backend memory" }],
            [".", "CPUUtilization", ".", ".", ".", aws_ecs_service.service["frontend"].name, { stat = "Average", label = "frontend CPU" }],
            [".", "MemoryUtilization", ".", ".", ".", ".", { stat = "Average", label = "frontend memory" }]
          ]
          yAxis = { left = { min = 0, max = 100 } }
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 8
        width  = 12
        height = 6
        properties = {
          title  = "PostgreSQL capacity"
          region = var.aws_region
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", aws_db_instance.main.identifier, { stat = "Average", label = "CPU", yAxis = "left" }],
            [".", "FreeStorageSpace", ".", ".", { stat = "Minimum", label = "free storage", yAxis = "right" }]
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 14
        width  = 12
        height = 6
        properties = {
          title  = "Valkey primary capacity"
          region = var.aws_region
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/ElastiCache", "EngineCPUUtilization", "ReplicationGroupId", aws_elasticache_replication_group.main.id, "Role", "Primary", { stat = "Maximum", label = "engine CPU" }],
            [".", "DatabaseMemoryUsageCountedForEvictPercentage", ".", ".", ".", ".", { stat = "Maximum", label = "memory for eviction" }]
          ]
          yAxis = { left = { min = 0, max = 100 } }
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 14
        width  = 12
        height = 6
        properties = {
          title  = "RabbitMQ broker health"
          region = var.aws_region
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/AmazonMQ", "SystemCpuUtilization", "Broker", aws_mq_broker.main.broker_name, { stat = "Average", label = "CPU", yAxis = "left" }],
            [".", "MessageReadyCount", ".", ".", { stat = "Maximum", label = "ready messages", yAxis = "right" }]
          ]
        }
      }
    ]
  }
}

resource "aws_cloudwatch_dashboard" "operations" {
  dashboard_name = "${local.prefix}-operations"
  dashboard_body = jsonencode(local.operations_dashboard_body)
}

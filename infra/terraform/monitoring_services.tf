locals {
  monitored_services = {
    backend = {
      target_group_suffix    = aws_lb_target_group.backend.arn_suffix
      p95_latency_seconds    = 0.75
      latency_alarm_severity = "P1"
    }
    frontend = {
      target_group_suffix    = aws_lb_target_group.frontend.arn_suffix
      p95_latency_seconds    = 1.00
      latency_alarm_severity = "P2"
    }
  }

  error_rate_windows = merge([
    for service, settings in local.monitored_services : {
      "${service}_fast" = {
        service              = service
        target_group_suffix  = settings.target_group_suffix
        severity             = "P1"
        period_seconds       = 60
        evaluation_periods   = 5
        datapoints_to_alarm  = 2
        threshold_percentage = 5
      }
      "${service}_slow" = {
        service              = service
        target_group_suffix  = settings.target_group_suffix
        severity             = "P2"
        period_seconds       = 300
        evaluation_periods   = 6
        datapoints_to_alarm  = 3
        threshold_percentage = 1
      }
    }
  ]...)
}

resource "aws_cloudwatch_metric_alarm" "target_error_rate" {
  for_each = local.error_rate_windows

  alarm_name          = "${local.prefix}-${each.value.severity}-${replace(each.key, "_", "-")}-5xx-rate"
  alarm_description   = "${each.value.severity}: ${each.value.service} target errors are consuming the availability budget. Runbook: ${var.alert_routing.runbook_url}#service-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = each.value.evaluation_periods
  datapoints_to_alarm = each.value.datapoints_to_alarm
  threshold           = each.value.threshold_percentage
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  metric_query {
    id          = "error_rate"
    expression  = "IF(requests > 0, 100 * FILL(errors, 0) / requests, 0)"
    label       = "${each.value.service} target 5xx percentage"
    return_data = true
  }

  metric_query {
    id          = "errors"
    return_data = false
    metric {
      metric_name = "HTTPCode_Target_5XX_Count"
      namespace   = "AWS/ApplicationELB"
      period      = each.value.period_seconds
      stat        = "Sum"
      dimensions = {
        LoadBalancer = aws_lb.main.arn_suffix
        TargetGroup  = each.value.target_group_suffix
      }
    }
  }

  metric_query {
    id          = "requests"
    return_data = false
    metric {
      metric_name = "RequestCount"
      namespace   = "AWS/ApplicationELB"
      period      = each.value.period_seconds
      stat        = "Sum"
      dimensions = {
        LoadBalancer = aws_lb.main.arn_suffix
        TargetGroup  = each.value.target_group_suffix
      }
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "load_balancer_error_rate" {
  alarm_name          = "${local.prefix}-P1-load-balancer-5xx-rate"
  alarm_description   = "P1: the load balancer is generating errors before requests reach a target. Runbook: ${var.alert_routing.runbook_url}#service-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 2
  threshold           = 1
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  metric_query {
    id          = "error_rate"
    expression  = "IF(requests > 0, 100 * FILL(errors, 0) / requests, 0)"
    label       = "load balancer 5xx percentage"
    return_data = true
  }

  metric_query {
    id          = "errors"
    return_data = false
    metric {
      metric_name = "HTTPCode_ELB_5XX_Count"
      namespace   = "AWS/ApplicationELB"
      period      = 60
      stat        = "Sum"
      dimensions  = { LoadBalancer = aws_lb.main.arn_suffix }
    }
  }

  metric_query {
    id          = "requests"
    return_data = false
    metric {
      metric_name = "RequestCount"
      namespace   = "AWS/ApplicationELB"
      period      = 60
      stat        = "Sum"
      dimensions  = { LoadBalancer = aws_lb.main.arn_suffix }
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "target_latency" {
  for_each = local.monitored_services

  alarm_name                            = "${local.prefix}-${each.value.latency_alarm_severity}-${each.key}-p95-latency"
  alarm_description                     = "${each.value.latency_alarm_severity}: ${each.key} p95 target response time exceeds its SLO threshold. Runbook: ${var.alert_routing.runbook_url}#service-latency"
  comparison_operator                   = "GreaterThanThreshold"
  evaluation_periods                    = 5
  datapoints_to_alarm                   = 3
  threshold                             = each.value.p95_latency_seconds
  namespace                             = "AWS/ApplicationELB"
  metric_name                           = "TargetResponseTime"
  extended_statistic                    = "p95"
  period                                = 60
  treat_missing_data                    = "notBreaching"
  evaluate_low_sample_count_percentiles = "ignore"
  alarm_actions                         = local.alarm_actions
  ok_actions                            = local.alarm_actions
  dimensions = {
    LoadBalancer = aws_lb.main.arn_suffix
    TargetGroup  = each.value.target_group_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "unhealthy_targets" {
  for_each = local.monitored_services

  alarm_name          = "${local.prefix}-P1-${each.key}-unhealthy-targets"
  alarm_description   = "P1: ${each.key} has unhealthy load-balancer targets. Runbook: ${var.alert_routing.runbook_url}#target-health"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  datapoints_to_alarm = 2
  threshold           = 0
  namespace           = "AWS/ApplicationELB"
  metric_name         = "UnHealthyHostCount"
  period              = 60
  statistic           = "Maximum"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions = {
    LoadBalancer = aws_lb.main.arn_suffix
    TargetGroup  = each.value.target_group_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_cpu" {
  for_each = local.monitored_services

  alarm_name          = "${local.prefix}-P2-${each.key}-ecs-cpu"
  alarm_description   = "P2: ${each.key} ECS CPU remains above 85 percent. Runbook: ${var.alert_routing.runbook_url}#ecs-saturation"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 85
  namespace           = "AWS/ECS"
  metric_name         = "CPUUtilization"
  period              = 60
  statistic           = "Average"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.service[each.key].name
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_memory" {
  for_each = local.monitored_services

  alarm_name          = "${local.prefix}-P2-${each.key}-ecs-memory"
  alarm_description   = "P2: ${each.key} ECS memory remains above 85 percent. Runbook: ${var.alert_routing.runbook_url}#ecs-saturation"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 85
  namespace           = "AWS/ECS"
  metric_name         = "MemoryUtilization"
  period              = 60
  statistic           = "Average"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.service[each.key].name
  }
}

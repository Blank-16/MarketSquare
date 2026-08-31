resource "aws_cloudwatch_metric_alarm" "rds_cpu" {
  alarm_name          = "${local.prefix}-P2-rds-cpu"
  alarm_description   = "P2: PostgreSQL CPU remains above 80 percent. Runbook: ${var.alert_routing.runbook_url}#postgresql"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 80
  namespace           = "AWS/RDS"
  metric_name         = "CPUUtilization"
  period              = 60
  statistic           = "Average"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
}

resource "aws_cloudwatch_metric_alarm" "rds_free_storage" {
  alarm_name          = "${local.prefix}-P1-rds-free-storage"
  alarm_description   = "P1: PostgreSQL has less than 20 GiB free storage. Runbook: ${var.alert_routing.runbook_url}#postgresql"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 3
  datapoints_to_alarm = 2
  threshold           = 20 * 1024 * 1024 * 1024
  namespace           = "AWS/RDS"
  metric_name         = "FreeStorageSpace"
  period              = 60
  statistic           = "Minimum"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions          = { DBInstanceIdentifier = aws_db_instance.main.identifier }
}

resource "aws_cloudwatch_metric_alarm" "valkey_engine_cpu" {
  alarm_name          = "${local.prefix}-P2-valkey-engine-cpu"
  alarm_description   = "P2: a primary Valkey engine remains above 80 percent CPU. Runbook: ${var.alert_routing.runbook_url}#valkey"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 80
  namespace           = "AWS/ElastiCache"
  metric_name         = "EngineCPUUtilization"
  period              = 60
  statistic           = "Maximum"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions = {
    ReplicationGroupId = aws_elasticache_replication_group.main.id
    Role               = "Primary"
  }
}

resource "aws_cloudwatch_metric_alarm" "valkey_memory" {
  alarm_name          = "${local.prefix}-P1-valkey-memory"
  alarm_description   = "P1: primary Valkey memory counted for eviction exceeds 80 percent. Runbook: ${var.alert_routing.runbook_url}#valkey"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 80
  namespace           = "AWS/ElastiCache"
  metric_name         = "DatabaseMemoryUsageCountedForEvictPercentage"
  period              = 60
  statistic           = "Maximum"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions = {
    ReplicationGroupId = aws_elasticache_replication_group.main.id
    Role               = "Primary"
  }
}

resource "aws_cloudwatch_metric_alarm" "mq_cpu" {
  alarm_name          = "${local.prefix}-P2-rabbitmq-cpu"
  alarm_description   = "P2: RabbitMQ broker CPU remains above 80 percent. Runbook: ${var.alert_routing.runbook_url}#rabbitmq"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 80
  namespace           = "AWS/AmazonMQ"
  metric_name         = "SystemCpuUtilization"
  period              = 60
  statistic           = "Average"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions          = { Broker = aws_mq_broker.main.broker_name }
}

resource "aws_cloudwatch_metric_alarm" "mq_memory" {
  alarm_name          = "${local.prefix}-P1-rabbitmq-memory"
  alarm_description   = "P1: RabbitMQ broker memory exceeds 80 percent of its limit. Runbook: ${var.alert_routing.runbook_url}#rabbitmq"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  datapoints_to_alarm = 3
  threshold           = 80
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  metric_query {
    id          = "memory_percentage"
    expression  = "IF(memory_limit > 0, 100 * memory_used / memory_limit, 0)"
    label       = "RabbitMQ memory percentage"
    return_data = true
  }

  metric_query {
    id          = "memory_used"
    return_data = false
    metric {
      metric_name = "RabbitMQMemUsed"
      namespace   = "AWS/AmazonMQ"
      period      = 60
      stat        = "Maximum"
      dimensions  = { Broker = aws_mq_broker.main.broker_name }
    }
  }

  metric_query {
    id          = "memory_limit"
    return_data = false
    metric {
      metric_name = "RabbitMQMemLimit"
      namespace   = "AWS/AmazonMQ"
      period      = 60
      stat        = "Maximum"
      dimensions  = { Broker = aws_mq_broker.main.broker_name }
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "mq_ready_messages" {
  alarm_name          = "${local.prefix}-P2-rabbitmq-ready-messages"
  alarm_description   = "P2: RabbitMQ has more than 1000 ready messages for 15 minutes. Runbook: ${var.alert_routing.runbook_url}#rabbitmq"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  datapoints_to_alarm = 3
  threshold           = 1000
  namespace           = "AWS/AmazonMQ"
  metric_name         = "MessageReadyCount"
  period              = 300
  statistic           = "Maximum"
  treat_missing_data  = "breaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions
  dimensions          = { Broker = aws_mq_broker.main.broker_name }
}

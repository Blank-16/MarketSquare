variable "name" {
  type        = string
  description = "Resource name prefix."
  default     = "marketsquare"
}

variable "environment" {
  type        = string
  description = "Deployment environment name."
  default     = "production"
}

variable "aws_region" {
  type        = string
  description = "AWS region for the marketplace stack."
  default     = "us-east-1"
}

variable "vpc_cidr" {
  type        = string
  description = "CIDR assigned to the marketplace VPC."
  default     = "10.40.0.0/16"
}

variable "certificate_arn" {
  type        = string
  description = "ACM certificate ARN used by the public HTTPS listener."
}

variable "frontend_origin" {
  type        = string
  description = "Canonical HTTPS frontend origin allowed by CORS and Stripe redirects."
}

variable "backend_image" {
  type        = string
  description = "Immutable backend image URI, preferably addressed by digest."
}

variable "frontend_image" {
  type        = string
  description = "Immutable frontend image URI, preferably addressed by digest."
}

variable "stripe_secret_key" {
  type        = string
  description = "Stripe test or live secret key."
  sensitive   = true
}

variable "stripe_webhook_secret" {
  type        = string
  description = "Stripe endpoint signing secret."
  sensitive   = true
}

variable "edge_certificate_arn" {
  type        = string
  description = "ACM certificate ARN in us-east-1 covering the storefront hostname served by CloudFront."

  validation {
    condition     = can(regex("^arn:[^:]+:acm:us-east-1:[0-9]{12}:certificate/.+$", var.edge_certificate_arn))
    error_message = "CloudFront requires an ACM certificate in us-east-1."
  }
}

variable "edge_price_class" {
  type        = string
  description = "CloudFront price class. PriceClass_All serves from every edge location."
  default     = "PriceClass_All"

  validation {
    condition     = contains(["PriceClass_All", "PriceClass_200", "PriceClass_100"], var.edge_price_class)
    error_message = "Use PriceClass_All, PriceClass_200, or PriceClass_100."
  }
}

variable "edge_waf_rate_limit" {
  type        = number
  description = "Requests per client IP per five minutes before the edge WAF blocks. Includes cached asset requests."
  default     = 10000

  validation {
    condition     = var.edge_waf_rate_limit >= 100
    error_message = "The edge rate limit must be at least 100 requests per five minutes."
  }
}

variable "backend_desired_count" {
  type        = number
  description = "Initial backend task count. Autoscaling owns the value after creation."
  default     = 6
}

variable "frontend_desired_count" {
  type        = number
  description = "Initial frontend task count. Autoscaling owns the value after creation."
  default     = 4
}

variable "backend_cpu" {
  type        = number
  description = "Backend Fargate CPU units."
  default     = 2048
}

variable "backend_memory" {
  type        = number
  description = "Backend Fargate memory in MiB."
  default     = 4096
}

variable "frontend_cpu" {
  type        = number
  description = "Frontend Fargate CPU units."
  default     = 1024
}

variable "frontend_memory" {
  type        = number
  description = "Frontend Fargate memory in MiB."
  default     = 2048
}

variable "backend_min_capacity" {
  type        = number
  description = "Backend autoscaling floor. Sized to absorb a burst while new tasks start."
  default     = 6
}

variable "backend_max_capacity" {
  type        = number
  description = "Backend autoscaling ceiling. Keep max capacity times backend_db_pool_size below the RDS Proxy connection limit."
  default     = 100
}

variable "frontend_min_capacity" {
  type        = number
  description = "Frontend autoscaling floor."
  default     = 4
}

variable "frontend_max_capacity" {
  type        = number
  description = "Frontend autoscaling ceiling."
  default     = 60
}

variable "backend_requests_per_target" {
  type        = number
  description = "Target ALB requests per minute per backend task. Tune from load-test saturation."
  default     = 12000
}

variable "frontend_requests_per_target" {
  type        = number
  description = "Target ALB requests per minute per frontend task. Tune from load-test saturation."
  default     = 24000
}

variable "backend_db_pool_size" {
  type        = number
  description = "Hikari maximum pool size per backend task."
  default     = 20
}

variable "db_instance_class" {
  type    = string
  default = "db.r7g.xlarge"
}

variable "db_allocated_storage" {
  type        = number
  description = "Initial gp3 storage in GiB. Provisioned IOPS and throughput require at least 400."
  default     = 400

  validation {
    condition     = var.db_allocated_storage >= 400
    error_message = "Provisioned gp3 IOPS and throughput on PostgreSQL require at least 400 GiB."
  }
}

variable "db_iops" {
  type        = number
  description = "Provisioned gp3 IOPS."
  default     = 12000
}

variable "db_storage_throughput" {
  type        = number
  description = "Provisioned gp3 throughput in MiB/s."
  default     = 500
}

variable "redis_node_type" {
  type    = string
  default = "cache.r7g.large"
}

variable "redis_shards" {
  type        = number
  description = "Valkey node groups. Each shard has one replica."
  default     = 3
}

variable "mq_instance_type" {
  type    = string
  default = "mq.m7g.large"
}

variable "alert_routing" {
  description = "Required production alert destinations and the HTTPS runbook linked from every alarm."
  type = object({
    notification_emails          = set(string)
    additional_alarm_action_arns = set(string)
    runbook_url                  = string
  })

  validation {
    condition = (
      length(var.alert_routing.notification_emails) > 0 ||
      length(var.alert_routing.additional_alarm_action_arns) > 0
    )
    error_message = "Configure at least one email or additional alarm action ARN."
  }

  validation {
    condition = alltrue([
      for email in var.alert_routing.notification_emails :
      can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", email))
    ])
    error_message = "Every alert notification email must be syntactically valid."
  }

  validation {
    condition = alltrue([
      for arn in var.alert_routing.additional_alarm_action_arns :
      can(regex("^arn:[^:]+:[^:]+:[^:]*:[^:]*:.+$", arn))
    ])
    error_message = "Every additional alarm action must be a syntactically valid ARN."
  }

  validation {
    condition     = can(regex("^https://[^\\s]+$", var.alert_routing.runbook_url))
    error_message = "The operations runbook URL must use HTTPS."
  }
}

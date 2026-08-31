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

variable "backend_desired_count" {
  type    = number
  default = 3
}

variable "frontend_desired_count" {
  type    = number
  default = 3
}

variable "db_instance_class" {
  type    = string
  default = "db.r7g.large"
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

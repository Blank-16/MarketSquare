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

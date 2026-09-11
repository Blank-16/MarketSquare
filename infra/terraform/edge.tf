locals {
  storefront_hostname = split("/", trimprefix(var.frontend_origin, "https://"))[0]

  # Anonymous catalog reads are cached at the edge. The backend decides eligibility per response through
  # Cache-Control, so authenticated and error responses are never stored.
  public_catalog_paths = [
    "/api/v1/products",
    "/api/v1/products/*",
    "/api/v1/categories",
    "/api/v1/categories/*",
  ]

  immutable_asset_paths = ["/_next/static/*", "/images/*", "/assets/*"]
}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

# Forwards the viewer Host header so the ALB certificate for the storefront hostname validates, and adds
# CloudFront-Viewer-Address so the API can rate-limit the real client instead of an edge address.
data "aws_cloudfront_origin_request_policy" "viewer_and_edge_headers" {
  name = "Managed-AllViewerAndCloudFrontHeaders-2022-06"
}

resource "random_password" "origin_verify" {
  length  = 48
  special = false
}

resource "aws_cloudfront_cache_policy" "public_catalog" {
  name        = "${local.prefix}-public-catalog"
  comment     = "Origin-controlled TTL. Authorization is part of the key so signed-in users never share entries."
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 300

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true

    cookies_config {
      cookie_behavior = "none"
    }

    headers_config {
      header_behavior = "whitelist"
      headers {
        items = ["Authorization"]
      }
    }

    query_strings_config {
      query_string_behavior = "all"
    }
  }
}

# Next.js serves HTML and React Server Component payloads from the same URL. The RSC headers and the _rsc
# query parameter keep them in separate cache entries. The 60 second ceiling bounds stale HTML after a deploy.
resource "aws_cloudfront_cache_policy" "frontend_pages" {
  name        = "${local.prefix}-frontend-pages"
  comment     = "Short-lived HTML caching that keeps RSC payloads separate."
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 60

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true

    cookies_config {
      cookie_behavior = "none"
    }

    headers_config {
      header_behavior = "whitelist"
      headers {
        items = ["RSC", "Next-Router-Prefetch", "Next-Router-State-Tree", "Next-Url"]
      }
    }

    query_strings_config {
      query_string_behavior = "all"
    }
  }
}

resource "aws_wafv2_web_acl" "edge" {
  provider = aws.edge

  name  = "${local.prefix}-edge"
  scope = "CLOUDFRONT"

  default_action {
    allow {}
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "${local.prefix}-edge"
    sampled_requests_enabled   = true
  }

  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 10

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "edge-common"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "AWSManagedRulesKnownBadInputsRuleSet"
    priority = 20

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesKnownBadInputsRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "edge-known-bad-inputs"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "PerClientRateLimit"
    priority = 30

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = var.edge_waf_rate_limit
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "edge-rate-limit"
      sampled_requests_enabled   = true
    }
  }
}

resource "aws_cloudfront_distribution" "main" {
  enabled         = true
  is_ipv6_enabled = true
  http_version    = "http2and3"
  comment         = "${local.prefix} storefront and API"
  aliases         = [local.storefront_hostname]
  price_class     = var.edge_price_class
  web_acl_id      = aws_wafv2_web_acl.edge.arn

  origin {
    origin_id   = "alb"
    domain_name = aws_lb.main.dns_name

    custom_header {
      name  = "X-Origin-Verify"
      value = random_password.origin_verify.result
    }

    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_protocol_policy   = "https-only"
      origin_ssl_protocols     = ["TLSv1.2"]
      origin_read_timeout      = 30
      origin_keepalive_timeout = 50
    }
  }

  dynamic "ordered_cache_behavior" {
    for_each = local.public_catalog_paths

    content {
      path_pattern             = ordered_cache_behavior.value
      target_origin_id         = "alb"
      viewer_protocol_policy   = "redirect-to-https"
      allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
      cached_methods           = ["GET", "HEAD"]
      compress                 = true
      cache_policy_id          = aws_cloudfront_cache_policy.public_catalog.id
      origin_request_policy_id = data.aws_cloudfront_origin_request_policy.viewer_and_edge_headers.id
    }
  }

  ordered_cache_behavior {
    path_pattern             = "/api/*"
    target_origin_id         = "alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.viewer_and_edge_headers.id
  }

  dynamic "ordered_cache_behavior" {
    for_each = local.immutable_asset_paths

    content {
      path_pattern             = ordered_cache_behavior.value
      target_origin_id         = "alb"
      viewer_protocol_policy   = "redirect-to-https"
      allowed_methods          = ["GET", "HEAD", "OPTIONS"]
      cached_methods           = ["GET", "HEAD"]
      compress                 = true
      cache_policy_id          = data.aws_cloudfront_cache_policy.optimized.id
      origin_request_policy_id = data.aws_cloudfront_origin_request_policy.viewer_and_edge_headers.id
    }
  }

  default_cache_behavior {
    target_origin_id         = "alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = aws_cloudfront_cache_policy.frontend_pages.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.viewer_and_edge_headers.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = var.edge_certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

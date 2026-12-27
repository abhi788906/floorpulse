terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "FloorPulse"
      ManagedBy   = "Terraform"
      Environment = var.environment
      CostCenter  = "AmplifyFreeTier"
    }
  }
}

resource "aws_amplify_app" "floorpulse" {
  name                     = "${var.project_name}-${var.environment}"
  repository               = var.github_repository
  access_token             = var.github_access_token
  platform                 = "WEB"
  enable_branch_auto_build = true
  enable_auto_branch_creation = false

  build_spec = <<-EOT
    version: 1
    frontend:
      phases:
        preBuild:
          commands:
            - npm ci
        build:
          commands:
            - npm run test
            - npm run build
      artifacts:
        baseDirectory: dist
        files:
          - '**/*'
      cache:
        paths:
          - node_modules/**/*
  EOT

  custom_rule {
    source = "</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>"
    status = "200"
    target = "/index.html"
  }

  custom_headers = <<-EOT
    customHeaders:
      - pattern: '**/*'
        headers:
          - key: 'Strict-Transport-Security'
            value: 'max-age=63072000; includeSubDomains; preload'
          - key: 'X-Frame-Options'
            value: 'DENY'
          - key: 'X-Content-Type-Options'
            value: 'nosniff'
          - key: 'Referrer-Policy'
            value: 'strict-origin-when-cross-origin'
          - key: 'Permissions-Policy'
            value: 'camera=(), microphone=(), geolocation=(self)'
  EOT

  environment_variables = {
    VITE_APP_ENV = var.environment
  }
}

resource "aws_amplify_branch" "main" {
  app_id            = aws_amplify_app.floorpulse.id
  branch_name       = var.branch_name
  framework         = "React - Vite"
  stage             = var.environment == "prod" ? "PRODUCTION" : "DEVELOPMENT"
  enable_auto_build = true
}

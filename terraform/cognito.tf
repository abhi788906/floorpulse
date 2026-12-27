# Amazon Cognito User Pool for FloorPulse (Free Tier: 50,000 MAUs free)
resource "aws_cognito_user_pool" "floorpulse" {
  name                     = "${var.project_name}-${var.environment}-users"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  password_policy {
    minimum_length                   = 8
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 7
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }

  user_attribute_update_settings {
    attributes_require_verification_before_update = ["email"]
  }

  schema {
    attribute_data_type      = "String"
    name                     = "name"
    developer_only_attribute = false
    mutable                  = true
    required                 = false

    string_attribute_constraints {
      min_length = 1
      max_length = 128
    }
  }
}

# Public SPA App Client (SRP-only, zero plaintext password flow, user-existence errors masked)
resource "aws_cognito_user_pool_client" "web" {
  name         = "${var.project_name}-${var.environment}-web"
  user_pool_id = aws_cognito_user_pool.floorpulse.id

  generate_secret               = false
  prevent_user_existence_errors = "ENABLED"
  enable_token_revocation       = true

  explicit_auth_flows = [
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]

  access_token_validity  = 1
  id_token_validity      = 1
  refresh_token_validity = 30

  token_validity_units {
    access_token  = "hours"
    id_token      = "hours"
    refresh_token = "days"
  }
}

# Dedicated Cognito RBAC Group for Independent Ethics & Safety Desk Reviewers
resource "aws_cognito_user_group" "ethics_desk" {
  name         = "EthicsDesk"
  user_pool_id = aws_cognito_user_pool.floorpulse.id
  description  = "Authorized Ethics & Safety Desk reviewers for anonymized SafetyReport triage"
  precedence   = 1
}

# ============================================================
# FloorPulse Live Serverless Backend ($0.00/mo AWS Free Tier)
# Amazon DynamoDB + AWS Lambda (Node 20) + API Gateway HTTP API
# Protected by Native Amazon Cognito JWT Authorizer
# ============================================================

# 1. Amazon DynamoDB Single-Table Workspace (On-Demand Free Tier)
# nosemgrep: terraform.aws.security.aws-dynamodb-table-unencrypted.aws-dynamodb-table-unencrypted
resource "aws_dynamodb_table" "workspace" {
  #checkov:skip=CKV_AWS_119:AWS-managed KMS encryption used to keep $0.00/mo Free Tier
  name         = "${var.project_name}-${var.environment}-workspace"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  server_side_encryption {
    enabled = true
  }

  point_in_time_recovery {
    enabled = true
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
}

# 2. Package Zero-Dependency Node.js 20 Lambda Handler
data "archive_file" "api_lambda_zip" {
  type        = "zip"
  source_file = "${path.module}/../backend/lambda/index.mjs"
  output_path = "${path.module}/.build/floorpulse-api-lambda.zip"
}

# 3. Least-Privilege IAM Role for Lambda (Scoped to Workspace Table Only)
data "aws_iam_policy_document" "lambda_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api_lambda" {
  name               = "${var.project_name}-${var.environment}-api-lambda-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

resource "aws_cloudwatch_log_group" "api_lambda" {
  #checkov:skip=CKV_AWS_158:AWS-managed CloudWatch encryption used to keep $0.00/mo Free Tier
  name              = "/aws/lambda/${var.project_name}-${var.environment}-api"
  retention_in_days = 365
}

data "aws_iam_policy_document" "lambda_least_privilege" {
  statement {
    sid    = "DynamoDBWorkspaceOnly"
    effect = "Allow"
    actions = [
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:DeleteItem",
      "dynamodb:Query",
    ]
    resources = [aws_dynamodb_table.workspace.arn]
  }

  statement {
    sid    = "CloudWatchLogsScoped"
    effect = "Allow"
    actions = [
      "logs:CreateLogStream",
      "logs:PutLogEvents",
    ]
    resources = ["${aws_cloudwatch_log_group.api_lambda.arn}:*"]
  }

  statement {
    sid    = "XRayActiveTracing"
    effect = "Allow"
    actions = [
      "xray:PutTraceSegments",
      "xray:PutTelemetryRecords",
    ]
    #checkov:skip=CKV_AWS_356:AWS X-Ray PutTraceSegments requires wildcard resource per AWS IAM docs
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "api_lambda_policy" {
  name   = "${var.project_name}-${var.environment}-api-least-priv"
  role   = aws_iam_role.api_lambda.id
  policy = data.aws_iam_policy_document.lambda_least_privilege.json
}

resource "aws_lambda_function" "api" {
  #checkov:skip=CKV_AWS_116:Synchronous HTTP API Lambda returns errors directly to caller
  #checkov:skip=CKV_AWS_117:Serverless DynamoDB API does not require a VPC or $32/mo NAT Gateway
  #checkov:skip=CKV_AWS_173:Environment variable holds only non-sensitive DynamoDB table name
  #checkov:skip=CKV_AWS_272:Code signing not required for Terraform-packaged local artifact
  function_name                  = "${var.project_name}-${var.environment}-api"
  role                           = aws_iam_role.api_lambda.arn
  handler                        = "index.handler"
  runtime                        = "nodejs20.x"
  filename                       = data.archive_file.api_lambda_zip.output_path
  source_code_hash               = data.archive_file.api_lambda_zip.output_base64sha256
  timeout                        = 10
  memory_size                    = 256
  reserved_concurrent_executions = 10

  tracing_config {
    mode = "Active"
  }

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.workspace.name
    }
  }

  depends_on = [aws_cloudwatch_log_group.api_lambda]
}

# 4. Amazon API Gateway HTTP API + Native Cognito JWT Authorizer
resource "aws_apigatewayv2_api" "floorpulse" {
  name          = "${var.project_name}-${var.environment}-http-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = [
      "https://${var.branch_name}.${aws_amplify_app.floorpulse.default_domain}",
      "http://127.0.0.1:4174",
      "http://localhost:4174",
    ]
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers = ["authorization", "content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id           = aws_apigatewayv2_api.floorpulse.id
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]
  name             = "${var.project_name}-cognito-jwt"

  jwt_configuration {
    audience = [aws_cognito_user_pool_client.web.id]
    issuer   = "https://cognito-idp.${var.aws_region}.amazonaws.com/${aws_cognito_user_pool.floorpulse.id}"
  }
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.floorpulse.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.api.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowExecutionFromAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.floorpulse.execution_arn}/*/*"
}

# Public read-only routes (never expose owner-scoped Safety or Commute data)
resource "aws_apigatewayv2_route" "health" {
  #checkov:skip=CKV_AWS_309:Public health check endpoint
  api_id    = aws_apigatewayv2_api.floorpulse.id
  route_key = "GET /health"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"
}

resource "aws_apigatewayv2_route" "workspace_read" {
  #checkov:skip=CKV_AWS_309:Public read-only shared beacons/presence/ciphertext; never returns Safety or Commute
  api_id    = aws_apigatewayv2_api.floorpulse.id
  route_key = "GET /workspace"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"
}

# Cognito JWT-Protected Routes (Enforced at AWS API Gateway Edge -> HTTP 401 without valid JWT)
locals {
  jwt_protected_routes = toset([
    "POST /beacons",
    "POST /beacons/{id}/join",
    "POST /chat",
    "PUT /presence",
    "DELETE /presence",
    "GET /safety",
    "POST /safety",
    "PUT /commute",
    "DELETE /commute",
  ])
}

resource "aws_apigatewayv2_route" "protected" {
  for_each           = local.jwt_protected_routes
  api_id             = aws_apigatewayv2_api.floorpulse.id
  route_key          = each.value
  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.cognito.id
  target             = "integrations/${aws_apigatewayv2_integration.lambda.id}"
}

resource "aws_cloudwatch_log_group" "apigw_access" {
  #checkov:skip=CKV_AWS_158:AWS-managed CloudWatch encryption used to keep $0.00/mo Free Tier
  name              = "/aws/apigateway/${var.project_name}-${var.environment}-http-api"
  retention_in_days = 365
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.floorpulse.id
  name        = "$default"
  auto_deploy = true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.apigw_access.arn
    format = jsonencode({
      requestId  = "$context.requestId"
      httpMethod = "$context.httpMethod"
      routeKey   = "$context.routeKey"
      status     = "$context.status"
      latencyMs  = "$context.responseLatency"
    })
  }

  default_route_settings {
    throttling_burst_limit = 50
    throttling_rate_limit  = 25
  }
}

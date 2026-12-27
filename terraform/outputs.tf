output "amplify_app_id" {
  description = "AWS Amplify App ID"
  value       = aws_amplify_app.floorpulse.id
}

output "amplify_default_domain" {
  description = "Default Amplify Hosting domain"
  value       = aws_amplify_app.floorpulse.default_domain
}

output "amplify_live_url" {
  description = "Public HTTPS URL for the connected branch"
  value       = "https://${aws_amplify_branch.main.branch_name}.${aws_amplify_app.floorpulse.default_domain}"
}

output "cognito_user_pool_id" {
  description = "Amazon Cognito User Pool ID for FloorPulse authentication"
  value       = aws_cognito_user_pool.floorpulse.id
}

output "cognito_user_pool_client_id" {
  description = "Amazon Cognito SPA App Client ID (public, non-secret)"
  value       = aws_cognito_user_pool_client.web.id
}

output "api_base_url" {
  description = "Live Amazon API Gateway HTTP API Base URL (Cognito JWT Protected)"
  value       = aws_apigatewayv2_api.floorpulse.api_endpoint
}

output "dynamodb_table_name" {
  description = "Amazon DynamoDB Workspace Table Name"
  value       = aws_dynamodb_table.workspace.name
}

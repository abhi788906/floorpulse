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

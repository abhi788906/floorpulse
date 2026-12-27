variable "aws_region" {
  description = "AWS region for Amplify deployment"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Amplify application name prefix"
  type        = string
  default     = "floorpulse"
}

variable "environment" {
  description = "Deployment environment (dev or prod)"
  type        = string
  default     = "prod"
}

variable "github_repository" {
  description = "Public GitHub repository URL for FloorPulse"
  type        = string
  default     = "https://github.com/abhi788906/floorpulse"
}

variable "github_access_token" {
  description = "GitHub PAT with repo webhook access (passed via TF_VAR_github_access_token, never committed)"
  type        = string
  sensitive   = true
  default     = null
}

variable "branch_name" {
  description = "Git branch connected to AWS Amplify Hosting"
  type        = string
  default     = "main"
}

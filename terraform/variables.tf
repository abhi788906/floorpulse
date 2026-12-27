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

variable "branch_name" {
  description = "Amplify Hosting branch name for local artifact releases"
  type        = string
  default     = "main"
}

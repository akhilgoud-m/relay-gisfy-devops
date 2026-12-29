terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.100.0" }
  }
  backend "s3" {
    key          = "relay-gisfy/stockholm/terraform.tfstate"
    region       = "eu-north-1"
    encrypt      = true
    use_lockfile = true
  }
}
provider "aws" {
  region = "eu-north-1"
  default_tags {
    tags = { Project = "Relay" }
  }
}
variable "ami" {
  type = string
}
variable "key_name" {
  type = string
}
variable "runner_ip" {
  type = string
  validation {
    condition     = can(cidrnetmask("${var.runner_ip}/32"))
    error_message = "Supply a single IPv4 address."
  }
}
resource "aws_vpc" "log" {
  cidr_block           = "10.60.0.0/16"
  enable_dns_hostnames = true
  tags                 = { Name = "relay-gisfy" }
}
resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.log.id
}
resource "aws_subnet" "node" {
  count                   = 2
  vpc_id                  = aws_vpc.log.id
  availability_zone       = ["eu-north-1a", "eu-north-1b"][count.index]
  cidr_block              = "10.60.${count.index + 1}.0/24"
  map_public_ip_on_launch = true
}
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.log.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }
}
resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.node[count.index].id
  route_table_id = aws_route_table.public.id
}
resource "aws_security_group" "nodes" {
  vpc_id = aws_vpc.log.id
  name   = "relay-gisfy-nodes"
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["${var.runner_ip}/32"]
  }
  dynamic "ingress" {
    for_each = { api = 6443, kubelet = 10250, overlay = 8472 }
    content {
      from_port = ingress.value
      to_port   = ingress.value
      protocol  = ingress.key == "overlay" ? "udp" : "tcp"
      self      = true
    }
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
resource "aws_security_group" "web" {
  name   = "relay-gisfy-web"
  vpc_id = aws_vpc.log.id
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["${var.viewer_ip}/32"]
  }
}
resource "aws_instance" "node" {
  count                  = 2
  ami                    = var.ami
  instance_type          = "t3.medium"
  key_name               = var.key_name
  subnet_id              = aws_subnet.node[count.index].id
  vpc_security_group_ids = count.index == 0 ? [aws_security_group.nodes.id, aws_security_group.web.id] : [aws_security_group.nodes.id]
  metadata_options {
    http_tokens = "required"
  }
  root_block_device {
    volume_size = 24
    volume_type = "gp3"
    encrypted   = true
  }
  tags       = { Name = count.index == 0 ? "relay-gisfy-server" : "relay-gisfy-worker" }
  depends_on = [aws_route_table_association.public]
  lifecycle {
    prevent_destroy = true
  }
}
output "server" {
  value = aws_instance.node[0].public_ip
}
output "private" {
  value = aws_instance.node[0].private_ip
}
output "worker" {
  value = aws_instance.node[1].public_ip
}
variable "viewer_ip" {
  type = string
  validation {
    condition     = can(cidrnetmask("${var.viewer_ip}/32"))
    error_message = "Supply the viewer IPv4 address."
  }
}
output "ids" {
  value = aws_instance.node[*].id
}

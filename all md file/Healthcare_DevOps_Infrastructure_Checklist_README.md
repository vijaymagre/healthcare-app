# Healthcare DevOps Infrastructure – Health Check & Troubleshooting Notes

**AWS Region:** `ap-south-1`  
**AWS Account:** `937934926018`  
**Project:** `healthcare-app`  
**EKS Cluster:** `healthcare-dev`  
**ECR Repository:** `healthcare-app`  
**Terraform directory:** `~/healthcare-app/terraform`

> This README records commands, English and Marathi explanations, observed outputs, and current findings. Public IP addresses can change.

## 1. Current infrastructure status

| Component | Observed result | Status | Notes |
|---|---|---|---|
| AWS identity | IAM user `terrauser`, account `937934926018` | Working | AWS CLI authentication succeeded. |
| EC2 instances | `i-0f228e21c26cd9d60` and `i-033277657d1058996` are `running`; system and instance checks are `ok` | Running | Both reported EC2 status checks passed. |
| EKS control plane | `healthcare-dev`, `ACTIVE`, version `1.37` | Active | AWS reports the control plane active. |
| Kubernetes API from HP laptop | TCP `443` timed out to EKS endpoint IPs | Not reachable | `kubectl get nodes` and `kubectl get pods -A` cannot currently reach the API server. |
| ECR repository | `healthcare-app` exists | Available | URI shown below. |
| ECR images | Tags `1.0`, `4`, `5`, `6`, `7`, `8`, `14`, `15` | Available | Tag `15` was newest in the earlier timestamp check. |
| Project VPC | `vpc-09aeeaf189c46797c`, `10.0.0.0/16` | Available | Project VPC. |
| Project subnets | `10.0.1.0/24`, `10.0.2.0/24`, `10.0.101.0/24`, `10.0.102.0/24` | Available | All reported as available. |
| Terraform state | EKS, node group, EC2, ECR, IAM and VPC resources listed | Present | State presence alone does not prove resource health. |
| Terraform validation | `Success! The configuration is valid.` | Passed | Configuration validation passed. |
| Terraform refresh-only plan | Failed because `terraform.tfvars` does not exist | Needs input file | The refresh-only plan did not complete. |

### Main finding

AWS control plane, EC2 instances, and ECR repository are available. The main current issue is **network reachability from the HP laptop to the EKS Kubernetes API endpoint on TCP port 443**. A timeout is a network problem until proven otherwise; it is not yet evidence of Kubernetes RBAC failure.

## 2. AWS identity check

### Command

```bash
aws sts get-caller-identity
```

**English:** Returns the AWS identity currently used by the AWS CLI, including account ID and IAM user or assumed role.

**मराठी:** सध्या AWS CLI कोणत्या IAM User किंवा Role ने चालत आहे आणि कोणत्या AWS Account मध्ये काम करत आहे हे तपासते.

### Observed output

| Field | Observed value |
|---|---|
| Account | `937934926018` |
| ARN | `arn:aws:iam::937934926018:user/terrauser` |
| User type | IAM user |
| Result | Successful |

## 3. EC2 instance health check

### Command

```bash
aws ec2 describe-instance-status \
  --region ap-south-1 \
  --include-all-instances \
  --query 'InstanceStatuses[*].[InstanceId,InstanceState.Name,SystemStatus.Status,InstanceStatus.Status]' \
  --output table
```

**English:** Lists EC2 instance IDs, power state, AWS system status, and instance status checks. `running` means the instance is powered on; `ok` means the reported checks passed.

**मराठी:** EC2 instance चालू आहे का आणि AWS चे System Status व Instance Status checks पास झाले आहेत का ते दाखवते.

### Observed output

| Instance ID | State | System status | Instance status |
|---|---|---|---|
| `i-0f228e21c26cd9d60` | `running` | `ok` | `ok` |
| `i-033277657d1058996` | `running` | `ok` | `ok` |

**Meaning / अर्थ:** दोन्ही EC2 instances चालू आहेत आणि दाखवलेले health checks पास आहेत.

## 4. EKS cluster control-plane check

### Command

```bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.[name,status,version]' \
  --output table
```

**English:** Reads the EKS cluster name, control-plane status, and Kubernetes version from AWS.

**मराठी:** EKS cluster उपलब्ध आहे का, control plane `ACTIVE` आहे का आणि Kubernetes version कोणती आहे हे तपासते.

### Observed output

| Cluster | Status | Version |
|---|---|---|
| `healthcare-dev` | `ACTIVE` | `1.37` |

**Important / महत्त्वाचे:** `ACTIVE` means the EKS control plane is active. It does not prove the laptop can reach the Kubernetes API endpoint or that worker nodes are healthy.

## 5. Kubernetes API connectivity check

### Commands

```bash
kubectl get nodes -o wide
kubectl get pods -A
```

**English:** The first lists Kubernetes worker nodes and their details. The second lists pods in all namespaces.

**मराठी:** पहिली command cluster मधील worker nodes आणि त्यांचा status दाखवते. दुसरी सर्व namespaces मधील pods दाखवते.

### Observed result

Both commands returned connection timeouts similar to:

```text
Unable to connect to the server: dial tcp 13.203.60.211:443: i/o timeout
```

Earlier attempts also timed out to `3.108.21.188:443`.

| Check | Observed result | Meaning |
|---|---|---|
| Kubernetes API TCP 443 | Timeout | Laptop cannot currently establish a TCP connection to the EKS endpoint. |
| `kubectl get nodes` | Timeout | Node status cannot currently be retrieved from the laptop. |
| `kubectl get pods -A` | Timeout | Pod status cannot currently be retrieved from the laptop. |

**Troubleshooting / समस्या:** TCP timeout is a network reachability problem until proven otherwise. Do not start by changing Kubernetes RBAC or reinstalling kubectl.

## 6. Laptop public IP and EKS allowed CIDRs

### Commands

```bash
curl -4 https://checkip.amazonaws.com
```

```bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.resourcesVpcConfig.{Public:endpointPublicAccess,Private:endpointPrivateAccess,CIDRs:publicAccessCidrs}' \
  --output json
```

**English:** The first reports the laptop's current public IPv4 address. The second shows whether EKS public/private endpoint access is enabled and which source CIDRs are allowed to use the public endpoint.

**मराठी:** पहिली command Laptop चा सध्याचा public IP दाखवते. दुसरी EKS public/private endpoint enabled आहेत का आणि public endpoint साठी कोणते IP ranges allow आहेत ते दाखवते.

### Observed values at the last check

| Item | Value |
|---|---|
| Laptop public IP at last check | `152.56.5.175` |
| EKS public endpoint | `true` |
| EKS private endpoint | `true` |
| Allowed CIDR 1 | `152.56.5.48/32` |
| Allowed CIDR 2 | `152.56.3.33/32` |
| Allowed CIDR 3 | `152.56.5.32/32` |

**Diagnosis / निष्कर्ष:** At the last check, laptop IP `152.56.5.175` was not in the displayed EKS public access CIDR list. The laptop ISP address has changed several times (`152.56.5.32`, `.48`, `.175`, and earlier `.254`). Recheck immediately before changing the allowlist.

### Safe update approach

First get the current public IP:

```bash
CURRENT_IP=$(curl -4 -s https://checkip.amazonaws.com | tr -d '\n')
echo "$CURRENT_IP"
```

Then update EKS public access CIDRs, preserving any existing trusted IPs that are still needed. Example only; replace with the current IP:

```bash
aws eks update-cluster-config \
  --region ap-south-1 \
  --name healthcare-dev \
  --resources-vpc-config endpointPublicAccess=true,endpointPrivateAccess=true,publicAccessCidrs=152.56.5.175/32,152.56.5.48/32,152.56.3.33/32
```

Wait for the update:

```bash
aws eks wait cluster-active \
  --region ap-south-1 \
  --name healthcare-dev
```

Verify the allowlist:

```bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.resourcesVpcConfig.publicAccessCidrs' \
  --output json
```

Then test:

```bash
HOST=$(aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.endpoint' \
  --output text | sed 's|https://||')

nc -4 -vz -w 5 "$HOST" 443
kubectl get nodes
```

**Security note:** Do not use `0.0.0.0/0` just to avoid changing IPs. A `/32` allowlist is narrower. If the ISP changes the public IP frequently, consider a stable VPN/static egress IP or deploy from EC2 through the VPC/private endpoint.

## 7. ECR repository and image checks

### Commands

```bash
aws ecr describe-repositories \
  --region ap-south-1 \
  --query 'repositories[*].[repositoryName,repositoryUri]' \
  --output table
```

```bash
aws ecr describe-images \
  --region ap-south-1 \
  --repository-name healthcare-app \
  --query 'imageDetails[*].imageTags' \
  --output json
```

**English:** The first lists ECR repositories and image URIs. The second lists image tags stored in `healthcare-app`.

**मराठी:** पहिली command ECR repository आणि त्याचा पूर्ण URI दाखवते. दुसरी repository मध्ये push केलेले Docker image tags दाखवते.

### Observed output

| Repository | URI |
|---|---|
| `healthcare-app` | `937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app` |

| Available image tags |
|---|
| `1.0` |
| `4` |
| `5` |
| `6` |
| `7` |
| `8` |
| `14` |
| `15` |

Earlier timestamp query showed tag `15` as the newest among the last five reported images, pushed at `2026-12-26 23:28:36 +05:30`.

Verify a tag before deploying:

```bash
aws ecr describe-images \
  --region ap-south-1 \
  --repository-name healthcare-app \
  --image-ids imageTag=15 \
  --query 'imageDetails[0].[imageDigest,imagePushedAt]' \
  --output table
```

## 8. VPC and subnet checks

### Commands

```bash
aws ec2 describe-vpcs \
  --region ap-south-1 \
  --query 'Vpcs[*].[VpcId,State,CidrBlock]' \
  --output table
```

```bash
aws ec2 describe-subnets \
  --region ap-south-1 \
  --query 'Subnets[*].[SubnetId,State,CidrBlock,AvailabilityZone]' \
  --output table
```

**English:** Lists VPCs and subnets in the selected region, including IDs, state, CIDR blocks, and Availability Zones.

**मराठी:** AWS region मधील VPC आणि subnet IDs, त्यांची स्थिती, IP range आणि Availability Zone दाखवते.

### Observed VPCs

| VPC ID | State | CIDR |
|---|---|---|
| `vpc-070353e00f2e85c6c` | `available` | `172.31.0.0/16` |
| `vpc-09aeeaf189c46797c` | `available` | `10.0.0.0/16` |

### Observed subnets

| Subnet ID | State | CIDR | Availability Zone |
|---|---|---|---|
| `subnet-02f9e02a72146b82e` | `available` | `172.31.16.0/20` | `ap-south-1c` |
| `subnet-03a227f9aac816c7e` | `available` | `10.0.1.0/24` | `ap-south-1a` |
| `subnet-0a5c7da55d9831cb3` | `available` | `10.0.101.0/24` | `ap-south-1a` |
| `subnet-0bc8bf875e1061875` | `available` | `10.0.102.0/24` | `ap-south-1b` |
| `subnet-0856f8372a42c4e63` | `available` | `172.31.0.0/20` | `ap-south-1b` |
| `subnet-0d13a9903ef0bba83` | `available` | `10.0.2.0/24` | `ap-south-1b` |
| `subnet-0af36d7f88e429126` | `available` | `172.31.32.0/20` | `ap-south-1a` |

The project VPC is `vpc-09aeeaf189c46797c` (`10.0.0.0/16`). The `172.31.0.0/16` VPC is the default VPC.

## 9. Terraform state and validation

### Commands

```bash
cd ~/healthcare-app/terraform
terraform state list
```

```bash
terraform validate
```

**English:** `terraform state list` shows resource addresses tracked in the current Terraform state. `terraform validate` checks Terraform configuration syntax and consistency.

**मराठी:** `terraform state list` मध्ये Terraform state file मध्ये track होणारे resources दिसतात. `terraform validate` configuration मध्ये syntax किंवा configuration errors आहेत का ते तपासते.

### Observed resource groups

| Resource group | Resources observed |
|---|---|
| Data | `data.aws_ami.ubuntu` |
| ECR | `aws_ecr_repository.healthcare` |
| EKS | `aws_eks_cluster.healthcare`, `aws_eks_node_group.healthcare` |
| IAM | `aws_iam_role.eks_cluster`, `aws_iam_role.eks_nodes`, and policy attachments |
| EC2 | `aws_instance.healthcare_devops`, `aws_key_pair.healthcare_ec2`, `aws_security_group.healthcare_ec2` |
| VPC module | VPC, subnets, route tables, routes, internet gateway, NAT gateway, EIP, and related resources |

### Observed validation output

```text
Success! The configuration is valid.
```

| Check | Result |
|---|---|
| Terraform validation | Passed |
| Terraform state list | Resources present |
| Terraform refresh-only plan | Not completed; variables file missing |

**Important:** A resource appearing in Terraform state does not alone prove it is currently healthy in AWS.

## 10. Terraform variables file issue

### Failed command

```bash
terraform plan -refresh-only -var-file="terraform.tfvars"
```

### Observed error

```text
Error: Failed to read variables file

Given variables file terraform.tfvars does not exist.
```

**English:** Terraform could not find `terraform.tfvars` in the current Terraform working directory.

**मराठी:** सध्याच्या Terraform directory मध्ये `terraform.tfvars` file उपलब्ध नाही. त्यामुळे Terraform ला required variables मिळाले नाहीत.

### Safe next steps

Inspect variable declarations and existing files first:

```bash
cd ~/healthcare-app/terraform
ls -la
sed -n '1,180p' variables.tf
find . -maxdepth 2 -type f \( -name '*.tfvars' -o -name '*.tfvars.json' \) -print
```

Do not invent or overwrite database credentials. If a `terraform.tfvars` file is needed, create it using correct variable types and the existing intended values. Keep secrets out of Git.

After the correct variable file exists:

```bash
terraform plan -refresh-only -var-file="terraform.tfvars"
```

This is a plan-only command. Review the output; do not apply unless an apply is deliberately intended.

**Never run `terraform destroy` for a health check.** It can delete infrastructure.

## 11. Application and database facts

| Item | Value |
|---|---|
| Application | Node.js / Express |
| Application port | `3000` |
| Database | PostgreSQL |
| Database name | `healthcare` |
| Database user default in code | `appuser` |
| Database port default in code | `5432` |
| DB host default in code | `localhost` |
| Health endpoint | `/health` |
| SQL initialization file | `k8s/database/init.sql` |
| SQL table | `patients` |

The `/health` endpoint runs `SELECT 1` against PostgreSQL. Therefore, when deploying the application to Kubernetes, configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` correctly and make PostgreSQL available before expecting the health probe to pass.

## 12. Recommended next troubleshooting sequence

Run these in order from the HP laptop:

1. Check the current public IP:

   ```bash
   curl -4 https://checkip.amazonaws.com
   ```

2. Check EKS public access CIDRs:

   ```bash
   aws eks describe-cluster \
     --region ap-south-1 \
     --name healthcare-dev \
     --query 'cluster.resourcesVpcConfig.{Public:endpointPublicAccess,Private:endpointPrivateAccess,CIDRs:publicAccessCidrs}' \
     --output json
   ```

3. Confirm the current IP is included as `CURRENT_IP/32`.

4. Check EKS endpoint TCP port:

   ```bash
   HOST=$(aws eks describe-cluster \
     --region ap-south-1 \
     --name healthcare-dev \
     --query 'cluster.endpoint' \
     --output text | sed 's|https://||')

   nc -4 -vz -w 5 "$HOST" 443
   ```

5. Only after TCP connectivity succeeds, check Kubernetes:

   ```bash
   kubectl get nodes -o wide
   kubectl get pods -A
   ```

6. If TCP succeeds but `kubectl` reports `Unauthorized` or `Forbidden`, investigate EKS access entries and Kubernetes permissions. Do not treat a TCP timeout as an RBAC error.

7. Once cluster access is stable, inspect EBS CSI driver and StorageClass before deploying PostgreSQL:

   ```bash
   kubectl get storageclass
   kubectl get pods -n kube-system
   ```

## 13. Quick reference table

| # | Command | Purpose (English) | उपयोग (मराठी) | Expected healthy result |
|---:|---|---|---|---|
| 1 | `aws sts get-caller-identity` | Check active AWS identity | AWS user/role तपासणे | Account and ARN returned |
| 2 | `aws ec2 describe-instance-status --region ap-south-1 --include-all-instances --output table` | Check EC2 status checks | EC2 health तपासणे | `running`, `ok`, `ok` |
| 3 | `aws eks describe-cluster --region ap-south-1 --name healthcare-dev --query 'cluster.status' --output text` | Check EKS control plane | EKS cluster status तपासणे | `ACTIVE` |
| 4 | `kubectl get nodes -o wide` | Check Kubernetes nodes | Worker nodes तपासणे | Nodes show `Ready` |
| 5 | `kubectl get pods -A` | Check all Kubernetes pods | सर्व namespaces मधील pods तपासणे | System pods show healthy statuses |
| 6 | `aws ecr describe-repositories --region ap-south-1` | Check ECR repositories | ECR repository तपासणे | `healthcare-app` listed |
| 7 | `aws ecr describe-images --region ap-south-1 --repository-name healthcare-app` | Check image tags | Docker image tags तपासणे | Expected tags listed |
| 8 | `aws ec2 describe-vpcs --region ap-south-1` | Check VPCs | VPC तपासणे | Project VPC available |
| 9 | `aws ec2 describe-subnets --region ap-south-1` | Check subnets | Subnets तपासणे | Project subnets available |
| 10 | `terraform state list` | List tracked resources | Terraform state resources पाहणे | Expected resource addresses listed |
| 11 | `terraform validate` | Validate configuration | Terraform syntax/config तपासणे | `Success!` |
| 12 | `terraform plan -refresh-only` | Preview state refresh differences | AWS आणि Terraform state मधील फरक preview करणे | Plan completes without errors |

## 14. Safety reminders

- Do not run `terraform destroy` to check infrastructure.
- Do not run `terraform apply` until the plan has been reviewed.
- Do not put database passwords, access keys, or tokens in Git or share them in chat.
- Do not open the EKS public endpoint to `0.0.0.0/0` as a quick fix.
- A changing ISP public IP can make a `/32` allowlist stop working. Check the current IP before troubleshooting.
- A running EC2 instance and an `ACTIVE` EKS control plane do not automatically mean the Kubernetes API is reachable from the laptop.

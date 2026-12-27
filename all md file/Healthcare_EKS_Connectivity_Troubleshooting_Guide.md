# Healthcare DevOps -- EKS Connectivity Troubleshooting Guide

**Project:** Healthcare DevOps\
**AWS Region:** `ap-south-1`\
**EKS Cluster:** `healthcare-dev`\
**Date:** 27 December 2026

## 1. Executive Summary / थोडक्यात सारांश

### English

The HP laptop repeatedly timed out when connecting to the Amazon EKS
public API endpoint on TCP port 443. The laptop's public IP changed
frequently, while the EKS public endpoint allowlist contained only
specific `/32` IP addresses. This caused repeated IP allowlist
mismatches.

The long-term approach selected was to access the EKS private endpoint
from the Jenkins EC2 instance inside the same VPC. Jenkins and EKS are
in the same VPC, EKS private endpoint access is enabled, VPC DNS support
and hostnames are enabled, and an inbound TCP 443 rule from the Jenkins
security group to the EKS cluster security group was successfully added.

The latest confirmed result is that Jenkins EC2 resolves the EKS
endpoint to private IPs `10.0.1.99` and `10.0.2.129`. **The TCP 443
test, HTTPS test, and `kubectl get nodes` are still pending.**
Therefore, end-to-end private connectivity is not yet confirmed.

### मराठी

HP Laptop वरून EKS Public API endpoint च्या TCP 443 port ला connection
करताना वारंवार timeout येत होता. Laptop चा Public IP वारंवार बदलत होता आणि
EKS मध्ये ठरावीक `/32` IP addresses allow केले होते. त्यामुळे IP mismatch होत
होता.

कायमस्वरूपी उपाय म्हणून त्याच VPC मधील Jenkins EC2 वरून EKS Private Endpoint
वापरण्याचे ठरवले. Jenkins आणि EKS एकाच VPC मध्ये आहेत. EKS Private Endpoint,
VPC DNS Support आणि DNS Hostnames enabled आहेत. Jenkins Security Group
कडून EKS Cluster Security Group च्या TCP 443 port साठी inbound rule
यशस्वीपणे add केला आहे.

शेवटच्या तपासणीत Jenkins EC2 वरून EKS endpoint चे DNS resolution होऊन
`10.0.1.99` आणि `10.0.2.129` हे private IP मिळाले. **TCP 443 test, HTTPS
test आणि `kubectl get nodes` अजून pending आहेत.** त्यामुळे पूर्ण private
connectivity अजून confirm झालेली नाही.

## 2. Infrastructure Details / Infrastructure माहिती

  Resource                       Observed value
  ------------------------------ -------------------------------
  AWS Account                    `937934926018`
  Region                         `ap-south-1`
  EKS Cluster                    `healthcare-dev`
  EKS status                     `ACTIVE`
  VPC                            `vpc-09aeeaf189c46797c`
  EKS Cluster Security Group     `sg-086de996486ed0165`
  Jenkins EC2 ID                 `i-033277657d1058996`
  Jenkins EC2 state              `running`
  Jenkins private IP             `10.0.101.213`
  Jenkins public IP (observed)   `13.206.141.232`
  Jenkins subnet                 `subnet-0a5c7da55d9831cb3`
  Jenkins Security Group         `sg-0513579d22f536ba2`
  Jenkins IAM role               `healthcare-jenkins-ec2-role`
  EKS private endpoint           Enabled
  EKS public endpoint            Enabled

Public IP बदलू शकतो. वापरण्यापूर्वी current value पुन्हा तपासा.

## 3. Original Problem / मूळ समस्या

Command run on the laptop:

``` bash
HOST=$(aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.endpoint' \
  --output text | sed 's|https://||')

nc -4 -vz -w 10 "$HOST" 443
```

Observed errors:

``` text
nc: connect to ... (3.108.21.188) port 443 (tcp) timed out
nc: connect to ... (13.203.60.211) port 443 (tcp) timed out
```

**English:** TCP connection to the public endpoint did not complete. A
timeout is a network connectivity symptom; it does not by itself prove
an IAM or Kubernetes RBAC issue.

**मराठी:** Public endpoint च्या TCP 443 port ला connection पूर्ण झाले नाही.
Timeout हा network connectivity चा संकेत आहे. यावरून IAM किंवा Kubernetes
RBAC problem आहे असे लगेच म्हणता येत नाही.

## 4. Public IP Change and CIDR Mismatch / IP बदल आणि CIDR mismatch

Public IPs observed during troubleshooting:

  Laptop public IP   Observation
  ------------------ ------------------
  `152.56.5.175`     Earlier observed
  `152.56.5.83`      Later observed
  `152.56.5.24`      Later observed
  `152.56.5.192`     Later observed
  `152.56.5.5`       Later observed

Examples of EKS allowlist states observed:

``` json
[
  "152.56.5.48/32",
  "152.56.3.33/32",
  "152.56.5.32/32",
  "152.56.5.175/32"
]
```

Later:

``` json
[
  "152.56.5.24/32"
]
```

At one point the laptop public IP was `152.56.5.192`, and later it
changed to `152.56.5.5`.

**English:** `/32` permits one exact IPv4 address. `152.56.5.24/32`
permits only `152.56.5.24`.

**मराठी:** `/32` म्हणजे एकच exact IPv4 address allow होतो.
`152.56.5.24/32` मध्ये फक्त `152.56.5.24` allow होतो. ISP ने IP बदलल्यास नवीन
IP allow करावा लागू शकतो.

## 5. Public Endpoint Troubleshooting Commands / Public Endpoint तपासणी Commands

### 5.1 Check current laptop public IP

``` bash
curl -4 https://checkip.amazonaws.com
```

**English:** Displays the public IPv4 address currently used by the
laptop.\
**मराठी:** Laptop सध्या वापरत असलेला Public IPv4 address दाखवतो.

### 5.2 Check EKS endpoint access and allowed CIDRs

``` bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.resourcesVpcConfig.{Public:endpointPublicAccess,Private:endpointPrivateAccess,CIDRs:publicAccessCidrs}' \
  --output json
```

**English:** Shows public/private endpoint settings and the public CIDR
allowlist.\
**मराठी:** EKS Public/Private Endpoint enabled आहेत का आणि कोणते Public
CIDR allow आहेत ते दाखवते.

### 5.3 Update public CIDR (temporary workaround)

Example command used for `152.56.5.24`:

``` bash
aws eks update-cluster-config \
  --region ap-south-1 \
  --name healthcare-dev \
  --resources-vpc-config endpointPublicAccess=true,endpointPrivateAccess=true,publicAccessCidrs=152.56.5.24/32
```

**English:** Requests an EKS endpoint configuration update. The supplied
CIDR list becomes the public endpoint allowlist; previous entries may be
replaced.

**मराठी:** EKS endpoint configuration update करते. दिलेली CIDR यादी public
endpoint allowlist म्हणून सेट होते. आधीचे CIDR replace होऊ शकतात; अनेक trusted
IP ठेवायचे असतील तर सर्व CIDR command मध्ये द्यावेत.

### 5.4 Wait for cluster active

``` bash
aws eks wait cluster-active \
  --region ap-south-1 \
  --name healthcare-dev
```

**English:** Waits for the EKS cluster to return to ACTIVE after an
update.\
**मराठी:** Update नंतर EKS cluster ACTIVE होईपर्यंत थांबते.

### 5.5 Check update status

Update ID observed:

`4f2ac7ff-85b9-32d9-8c63-b7ae717552d2`

``` bash
aws eks describe-update \
  --region ap-south-1 \
  --name healthcare-dev \
  --update-id 4f2ac7ff-85b9-32d9-8c63-b7ae717552d2
```

Observed status: `Successful`.

**English:** AWS confirmed that this endpoint access update completed
successfully.\
**मराठी:** AWS ने endpoint access update यशस्वी झाल्याचे confirm केले.

### 5.6 Verify current public CIDR

``` bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.resourcesVpcConfig.publicAccessCidrs' \
  --output json
```

**English:** Shows the currently configured public endpoint CIDR
allowlist.\
**मराठी:** EKS Public Endpoint साठी सध्या configure केलेले allowed CIDRs
दाखवते.

### 5.7 Test public endpoint TCP 443

``` bash
HOST=$(aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.endpoint' \
  --output text | sed 's|https://||')

nc -4 -vz -w 10 "$HOST" 443
```

**English:** Tests TCP connectivity to the EKS public endpoint on port
443.\
**मराठी:** EKS Public Endpoint च्या TCP 443 port ला connection होते का ते
तपासते.

Result during laptop troubleshooting: repeated timeout. The changing
public IP and CIDR mismatch were a major issue, but they may not explain
every timeout by themselves.

## 6. Verify Jenkins and EKS Are in the Same VPC / दोन्ही एकाच VPC मध्ये आहेत का तपासणे

### 6.1 Jenkins EC2 details

``` bash
aws ec2 describe-instances \
  --region ap-south-1 \
  --instance-ids i-033277657d1058996 \
  --query 'Reservations[].Instances[].{State:State.Name,PrivateIP:PrivateIpAddress,PublicIP:PublicIpAddress,VPC:VpcId,Subnet:SubnetId,SG:SecurityGroups[].GroupId}' \
  --output table
```

Observed: - State: `running` - Private IP: `10.0.101.213` - Public IP:
`13.206.141.232` - VPC: `vpc-09aeeaf189c46797c` - Subnet:
`subnet-0a5c7da55d9831cb3` - Security Group: `sg-0513579d22f536ba2`

**English:** Confirms the Jenkins EC2 instance state and networking
details.\
**मराठी:** Jenkins EC2 चालू आहे का आणि त्याचा VPC, subnet, private IP व
Security Group दाखवते.

### 6.2 EKS cluster details

``` bash
aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.{Status:status,Endpoint:resourcesVpcConfig.endpointPrivateAccess,Public:resourcesVpcConfig.endpointPublicAccess,VPC:resourcesVpcConfig.vpcId,ClusterSG:resourcesVpcConfig.clusterSecurityGroupId}' \
  --output table
```

Observed: - Status: `ACTIVE` - Private endpoint: `true` - Public
endpoint: `true` - VPC: `vpc-09aeeaf189c46797c` - Cluster SG:
`sg-086de996486ed0165`

**English:** Confirms the EKS private endpoint is enabled and EKS uses
the same VPC as Jenkins.\
**मराठी:** EKS Private Endpoint enabled आहे आणि EKS व Jenkins एकाच VPC
मध्ये आहेत याची खात्री होते.

### 6.3 Check VPC DNS support

``` bash
aws ec2 describe-vpc-attribute \
  --region ap-south-1 \
  --vpc-id vpc-09aeeaf189c46797c \
  --attribute enableDnsSupport
```

Observed: `EnableDnsSupport.Value = true`.

**English:** VPC DNS resolution support is enabled.\
**मराठी:** VPC DNS resolution support enabled आहे.

### 6.4 Check VPC DNS hostnames

``` bash
aws ec2 describe-vpc-attribute \
  --region ap-south-1 \
  --vpc-id vpc-09aeeaf189c46797c \
  --attribute enableDnsHostnames
```

Observed: `EnableDnsHostnames.Value = true`.

**English:** VPC DNS hostnames are enabled.\
**मराठी:** VPC DNS hostnames enabled आहेत.

## 7. Security Group Checks / Security Group तपासणी

### 7.1 Check EKS inbound rules

``` bash
aws ec2 describe-security-groups \
  --region ap-south-1 \
  --group-ids sg-086de996486ed0165 \
  --query 'SecurityGroups[0].IpPermissions' \
  --output json
```

Initially, only the EKS self-reference rule was visible. No Jenkins
source rule for TCP 443 was present.

### 7.2 Check Jenkins outbound rules

``` bash
aws ec2 describe-security-groups \
  --region ap-south-1 \
  --group-ids sg-0513579d22f536ba2 \
  --query 'SecurityGroups[0].IpPermissionsEgress' \
  --output json
```

Observed outbound rule:

``` json
[
  {
    "IpProtocol": "-1",
    "IpRanges": [
      {
        "CidrIp": "0.0.0.0/0"
      }
    ]
  }
]
```

**English:** Jenkins security group allows all outbound traffic.\
**मराठी:** Jenkins Security Group मधून सर्व outbound traffic allow आहे.

### 7.3 Check Jenkins inbound rules

``` bash
aws ec2 describe-security-groups \
  --region ap-south-1 \
  --group-ids sg-0513579d22f536ba2 \
  --query 'SecurityGroups[0].IpPermissions' \
  --output json
```

Observed inbound rules included: - TCP 80 from IPv6 `::/0` - TCP
`0–65535` from IPv4 `0.0.0.0/0`

**Security warning / सुरक्षा सूचना:** The `0–65535` IPv4 rule exposes all
TCP ports to the internet. This is a serious security risk. Do not
delete it blindly; first identify required services and trusted admin
IPs, then replace it with narrowly scoped rules.

### 7.4 Add Jenkins-to-EKS TCP 443 rule

The first attempt included an unsupported `--description` option and
failed. The successful command was:

``` bash
aws ec2 authorize-security-group-ingress \
  --region ap-south-1 \
  --group-id sg-086de996486ed0165 \
  --protocol tcp \
  --port 443 \
  --source-group sg-0513579d22f536ba2
```

Observed successful result: - `Return: true` - Rule ID:
`sgr-09963dd5455af236c` - EKS SG: `sg-086de996486ed0165` - Protocol:
TCP - Port: 443 - Source SG: `sg-0513579d22f536ba2`

**English:** Allows inbound TCP 443 to the EKS cluster security group
from resources using the Jenkins security group.\
**मराठी:** Jenkins Security Group मधून येणाऱ्या traffic ला EKS Cluster
Security Group च्या TCP 443 port वर access दिला.

### 7.5 Verify the new rule

``` bash
aws ec2 describe-security-groups \
  --region ap-south-1 \
  --group-ids sg-086de996486ed0165 \
  --query 'SecurityGroups[0].IpPermissions' \
  --output json
```

The latest output showed the TCP 443 rule with source group
`sg-0513579d22f536ba2`.

## 8. SSH to Jenkins EC2 / Jenkins EC2 मध्ये SSH

### 8.1 Check EC2 key pair name

``` bash
aws ec2 describe-instances \
  --region ap-south-1 \
  --instance-ids i-033277657d1058996 \
  --query 'Reservations[0].Instances[0].KeyName' \
  --output text
```

Observed key pair name:

``` text
healthcare-dev-ec2-key
```

### 8.2 List local SSH key files

``` bash
ls -lah ~/.ssh/
```

Observed private/public key files included: - `healthcare-ec2` -
`healthcare-ec2.pub` - `id_ed25519` - `id_ed25519.pub` -
`terraform-day11-key` - `terraform-day11-key.pub`

**Important:** The EC2 key pair name does not prove which local private
key file matches. The SSH session did connect, although the attempted
example command used a non-existent placeholder `YOUR_KEY.pem` and
printed a warning. It may have authenticated using another available SSH
identity or agent. Confirm the correct key before depending on it.

SSH command template (replace with the verified matching private key):

``` bash
ssh -i ~/.ssh/ACTUAL_PRIVATE_KEY ubuntu@13.206.141.232
```

**मराठी:** `ACTUAL_PRIVATE_KEY` ऐवजी योग्य private key file चे नाव द्या.
Private key ची contents कधीही share करू नका.

## 9. Jenkins EC2 AWS Identity / Jenkins AWS Identity

Run inside the Jenkins EC2 session:

``` bash
aws sts get-caller-identity
```

Observed identity: - Account: `937934926018` - Role:
`healthcare-jenkins-ec2-role` - ARN:
`arn:aws:sts::937934926018:assumed-role/healthcare-jenkins-ec2-role/i-033277657d1058996`

**English:** Jenkins EC2 is using the IAM role
`healthcare-jenkins-ec2-role`. This role must have the required EKS IAM
permissions and cluster access authorization for kubectl.

**मराठी:** Jenkins EC2 वर `healthcare-jenkins-ec2-role` IAM Role वापरला
जात आहे. `kubectl` access साठी या role ला आवश्यक IAM permissions आणि EKS
cluster authorization असणे गरजेचे आहे.

AWS CLI version observed:

``` bash
aws --version
```

``` text
aws-cli/2.44.8 Python/3.14.10 Linux/7.0.0-1021-aws exe/x86_64.ubuntu.24
```

## 10. Private DNS Test from Jenkins / Jenkins वरून Private DNS तपासणी

Run inside Jenkins EC2:

``` bash
HOST=$(aws eks describe-cluster \
  --region ap-south-1 \
  --name healthcare-dev \
  --query 'cluster.endpoint' \
  --output text | sed 's|https://||')

echo "$HOST"
getent ahostsv4 "$HOST"
```

Observed endpoint hostname:

``` text
2FB1F95A85C27CDEA0B8EF482DE5C0AE.gr7.ap-south-1.eks.amazonaws.com
```

Observed private IPs:

``` text
10.0.1.99
10.0.2.129
```

**English:** EKS endpoint DNS resolved to private VPC IP addresses from
Jenkins EC2. Private DNS resolution is confirmed.

**मराठी:** Jenkins EC2 वरून EKS endpoint चे DNS resolution झाले आणि private
IP addresses मिळाले. Private DNS resolution यशस्वी आहे.

**Note:** DNS resolution does not prove TCP 443 connectivity. The next
port test is required.

## 11. Remaining Steps / पुढील Pending Steps

### 11.1 Test TCP 443 from Jenkins EC2

Run inside Jenkins EC2:

``` bash
nc -vz -w 10 "$HOST" 443
```

If `nc` is missing:

``` bash
sudo apt update
sudo apt install netcat-openbsd -y
```

Then rerun the test.

**Expected:** `succeeded` or a successful TCP connection to port 443.

**मराठी:** `succeeded` output आल्यास Jenkins EC2 वरून EKS Private Endpoint
च्या TCP 443 port ला connection होत आहे.

If it times out, inspect: - EKS cluster security group attachment and
inbound rules. - Jenkins EC2 security group attachment and outbound
rules. - Subnet Network ACLs, including return traffic and ephemeral
ports. - VPC route tables and subnet connectivity. - Host firewall and
other network controls.

Do not assume the security-group rule alone guarantees connectivity.

### 11.2 HTTPS test after TCP succeeds

``` bash
curl -k -I --connect-timeout 10 "https://$HOST"
```

**English:** Tests HTTPS reachability. An HTTP `401` or `403` can still
show that the network and TLS endpoint responded;
authentication/authorization can be addressed separately.

**मराठी:** HTTPS endpoint response देतो का ते तपासते. `401` किंवा `403` आले
तरी network connection झालेले असू शकते; त्यानंतर authentication/authorization
तपासायचे.

### 11.3 Check kubectl client

``` bash
kubectl version --client
```

If unavailable, install a compatible kubectl client first.

### 11.4 Configure kubeconfig on Jenkins EC2

``` bash
aws eks update-kubeconfig \
  --region ap-south-1 \
  --name healthcare-dev
```

**English:** Creates or updates kubeconfig for the EKS cluster using the
Jenkins EC2 role credentials.

**मराठी:** Jenkins EC2 च्या IAM Role credentials वापरून EKS cluster साठी
kubeconfig configure करते.

### 11.5 Check Kubernetes nodes

``` bash
kubectl get nodes -o wide
```

**Expected:** Worker node(s) show status `Ready`.

If `Unauthorized` or `Forbidden` appears after TCP connectivity
succeeds, check the IAM role's EKS access entry/authentication mapping
and Kubernetes authorization.

## 12. Safety Notes / सुरक्षा सूचना

1.  Do **not** run `terraform destroy`. This troubleshooting does not
    require destroying infrastructure.
2.  Do not run `terraform apply` merely to test network connectivity.
3.  Do not disable the EKS public endpoint until Jenkins private
    connectivity and `kubectl` access are fully verified and an
    alternative admin path is confirmed.
4.  The Jenkins security group currently has a broad inbound IPv4 TCP
    rule `0–65535` from `0.0.0.0/0`. This is a serious security
    exposure. Harden it in a planned change after identifying required
    ports and trusted admin IPs.
5.  Never share private key contents, AWS secret keys, session tokens,
    or credentials.
6.  EKS `update-cluster-config` can replace the public CIDR allowlist.
    Include all required trusted CIDRs when updating it.
7.  A private DNS result is not the same as a successful TCP connection.

## 13. Current Status Checklist / सध्याची स्थिती

  Check                                     Status
  ----------------------------------------- -------------------------
  Jenkins EC2 running                       Confirmed
  Jenkins and EKS in same VPC               Confirmed
  EKS private endpoint enabled              Confirmed
  VPC DNS support enabled                   Confirmed
  VPC DNS hostnames enabled                 Confirmed
  Jenkins outbound SG rule                  All outbound observed
  EKS inbound TCP 443 from Jenkins SG       Added
  Jenkins EC2 SSH session                   Established
  Jenkins EC2 IAM role identity             Confirmed
  EKS private DNS resolution from Jenkins   Confirmed
  Jenkins to EKS TCP 443                    Pending
  HTTPS endpoint test                       Pending
  kubeconfig setup on Jenkins               Pending
  `kubectl get nodes`                       Pending
  Disable EKS public endpoint               Not done; do not do yet

## 14. Final Conclusion / अंतिम निष्कर्ष

### English

The original issue was repeated TCP 443 timeouts from the HP laptop to
the EKS public endpoint, with a frequently changing laptop public IP and
public CIDR allowlist mismatches.

The private-access setup is partially configured: - Jenkins and EKS are
in the same VPC. - EKS private endpoint and VPC DNS settings are
enabled. - An inbound TCP 443 rule from Jenkins SG to EKS cluster SG has
been added. - Jenkins EC2 resolves the EKS endpoint to private IPs.

The decisive remaining test is `nc -vz -w 10 "$HOST" 443` from Jenkins
EC2. Then validate HTTPS, configure kubeconfig, and run
`kubectl get nodes -o wide`. Only after all these steps succeed should
disabling the public endpoint be considered.

### मराठी

मूळ समस्या HP Laptop वरून EKS Public Endpoint च्या TCP 443 port ला timeout
येणे ही होती. Laptop चा Public IP वारंवार बदलत असल्यामुळे EKS CIDR allowlist
शी IP mismatch होत होता.

Private access setup अंशतः configure झाले आहे: - Jenkins आणि EKS एकाच VPC
मध्ये आहेत. - EKS Private Endpoint आणि VPC DNS settings enabled आहेत. -
Jenkins SG कडून EKS Cluster SG च्या TCP 443 port साठी inbound rule add केला
आहे. - Jenkins EC2 वरून EKS endpoint चे private DNS resolution यशस्वी झाले
आहे.

आता Jenkins EC2 वरून `nc -vz -w 10 "$HOST" 443` test करणे बाकी आहे. त्यानंतर
HTTPS, kubeconfig आणि `kubectl get nodes -o wide` तपासायचे आहे. हे सर्व
successful झाल्यावरच Public Endpoint बंद करण्याचा विचार करावा.

------------------------------------------------------------------------

**Document accuracy note:** This guide records the commands, outputs,
and changes reported in the troubleshooting conversation. Pending steps
are explicitly marked pending; unreported success has not been assumed.

# Healthcare DevOps Project – Practice Record

**Updated:** 28 December 2026  
**Project:** Healthcare Management Application  
**Stack:** Node.js/Express, PostgreSQL 16, Docker, Docker Compose, AWS ECR, Kind Kubernetes  
**Working directory:** `~/healthcare-app`

> हा report या संभाषणात तुम्ही शेअर केलेल्या commands आणि outputs वर आधारित आहे. Exact output उपलब्ध नसलेल्या ठिकाणी ते नमूद केले आहे.

## 1. Project overview

तुम्ही Healthcare API Docker मध्ये चालवले, PostgreSQL शी जोडले, ECR मधील image Kind Kubernetes node मध्ये load केली आणि Kubernetes वर app + database deploy केले. Kubernetes मधील Patient POST आणि GET API यशस्वी झाले.

### सध्याचा status

| Component | Status |
|---|---|
| Docker Compose App | Running (शेवटच्या तपासणीवेळी) |
| Docker Compose PostgreSQL | Running (शेवटच्या तपासणीवेळी) |
| AWS ECR login | Success |
| ECR image tag 17 | Pulled |
| Kind cluster | Running |
| Kubernetes node | Ready |
| Healthcare app pod | 1/1 Running |
| PostgreSQL pod | 1/1 Running |
| PostgreSQL PVC | 1Gi Bound |
| Health API | Healthy, database connected |
| Patient POST / GET | Success |

## 2. Architecture – project कसा दिसतो

### High-level architecture

```text
                   DEVELOPER
                       |
                       v
                  Git / GitHub
                       |
                       v
                Jenkins CI Pipeline
                 (Build and Test)
                       |
                       v
                  Docker Image
                       |
                       v
              Amazon ECR Registry
        healthcare-app:17 (image tag)
                       |
                       v
             KIND Kubernetes Cluster
                 healthcare-local
                       |
               Namespace: healthcare
                       |
          +------------+-------------+
          |                          |
          v                          v
    Healthcare App               PostgreSQL
    Deployment                   Deployment
    1 replica                    1 replica
    Port 3000                    Port 5432
          |                          |
          v                          v
    App ClusterIP                DB ClusterIP
       Service                    Service
          |                          |
          +------------+-------------+
                       |
                 DB connection
                       |
                       v
                PostgreSQL PVC
                    1Gi
```

### API request / data flow

```text
curl / Browser
      |
      v
localhost:3001
      |
      v
kubectl port-forward
      |
      v
healthcare-app Service :3000
      |
      v
Node.js / Express Pod
      |
      | DB_HOST=postgres
      | DB_PORT=5432
      v
postgres Service
      |
      v
PostgreSQL Pod
      |
      v
postgres-pvc (persistent storage)
```

**Note:** Jenkins CI practice आणि ECR image push आधीच्या project practice मधून नोंदलेले आहेत. या संभाषणात Kind deployment साठी image manually pull करून Kind मध्ये load केली. Jenkins-to-Kubernetes automatic CD अजून पूर्ण/verify झालेली नाही.

### Kubernetes resource tree

```text
healthcare-local (Kind cluster)
└── healthcare (Namespace)
    ├── Deployment: healthcare-app
    │   ├── Pod: healthcare-app-... (1/1 Running)
    │   └── Service: healthcare-app (ClusterIP :3000)
    ├── Deployment: postgres
    │   ├── Pod: postgres-... (1/1 Running)
    │   ├── Service: postgres (ClusterIP :5432)
    │   └── PVC: postgres-pvc (1Gi Bound)
    ├── Secret: healthcare-db-secret
    └── ConfigMap: healthcare-db-init
```

## 3. Important project values

| Item | Value |
|---|---|
| AWS region | `ap-south-1` |
| ECR registry | `937934926018.dkr.ecr.ap-south-1.amazonaws.com` |
| ECR repository | `healthcare-app` |
| Image | `937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17` |
| Kind cluster | `healthcare-local` |
| kubectl context | `kind-healthcare-local` |
| Namespace | `healthcare` |
| App port | `3000` |
| PostgreSQL port | `5432` |
| Port-forward URL | `http://localhost:3001` |
| Database | `healthcare` |
| DB user | `appuser` |
| Practice password | `localpassword` |

`localpassword` हा local learning password आहे. Production मध्ये strong secret वापरा; password Git मध्ये commit करू नका.

## 4. Commands you practiced – purpose and actual outputs

### A. Project folder

```bash
cd ~/healthcare-app
```

Project root directory मध्ये जाण्यासाठी.

### B. Kind cluster check

```bash
kind get clusters
```

Actual output:

```text
healthcare-local
```

```bash
docker ps -a --filter "name=healthcare-local"
```

Actual output मधील relevant details:

```text
15ef7c13fac0   kindest/node:v1.34.0   Up 7 hours   healthcare-local-control-plane
```

```bash
docker start healthcare-local-control-plane
```

Actual output:

```text
healthcare-local-control-plane
```

### C. kubeconfig and context

```bash
kind export kubeconfig --name healthcare-local
```

Actual output:

```text
Set kubectl context to "kind-healthcare-local"
```

```bash
kubectl config use-context kind-healthcare-local
```

Actual output:

```text
Switched to context "kind-healthcare-local".
```

```bash
kubectl config current-context
```

Actual output:

```text
kind-healthcare-local
```

### D. Kubernetes cluster checks

```bash
kubectl cluster-info
```

Actual output:

```text
Kubernetes control plane is running at https://127.0.0.1:34543
CoreDNS is running at https://127.0.0.1:34543/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy
```

```bash
kubectl get nodes -o wide
```

Actual relevant output:

```text
NAME                             STATUS   ROLES           VERSION   INTERNAL-IP
healthcare-local-control-plane   Ready    control-plane   v1.34.0   172.19.0.2
```

```bash
kubectl get pods -A
```

Actual system pods included CoreDNS, etcd, kindnet, kube-apiserver, kube-controller-manager, kube-proxy, kube-scheduler and local-path-provisioner. All showed `1/1 Running` in the shared output.

### E. ECR login

```bash
aws ecr get-login-password --region ap-south-1 \
| docker login --username AWS --password-stdin \
937934926018.dkr.ecr.ap-south-1.amazonaws.com
```

Actual output:

```text
WARNING! Your credentials are stored unencrypted in '/home/vijay/.docker/config.json'.
Configure a credential helper to remove this warning.
Login Succeeded
```

Meaning: ECR login succeeded. Docker warned that credentials are stored unencrypted in the local Docker config. Consider configuring a Docker credential helper.

### F. ECR image pull

```bash
docker pull 937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17
```

Actual output:

```text
17: Pulling from healthcare-app
Digest: sha256:69540c036d790b40dd77ed7544d81f4d34f7734b09072dedbea2948edb8bd7cd
Status: Image is up to date for 937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17
```

Meaning: image tag `17` local Docker मध्ये उपलब्ध झाली.

### G. Load image into Kind

```bash
kind load docker-image \
937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17 \
--name healthcare-local
```

Actual output:

```text
Image: "937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17"
with ID "sha256:69540c036d790b40dd77ed7544d81f4d34f7734b09072dedbea2948edb8bd7cd"
not yet present on node "healthcare-local-control-plane", loading...
```

Verify:

```bash
docker exec healthcare-local-control-plane crictl images
```

Actual relevant output:

```text
IMAGE                                                          TAG   IMAGE ID
937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app   17    560a0ed934bc9
```

Meaning: image Kind node मध्ये load झाली.

## 5. Kubernetes resources created

### Namespace

```bash
kubectl create namespace healthcare
```

Output:

```text
namespace/healthcare created
```

### Secret

```bash
kubectl create secret generic healthcare-db-secret \
  --namespace healthcare \
  --from-literal=POSTGRES_PASSWORD=localpassword
```

Output:

```text
secret/healthcare-db-secret created
```

### ConfigMap

```bash
kubectl create configmap healthcare-db-init \
  --namespace healthcare \
  --from-file=init.sql=k8s/database/init.sql
```

Output:

```text
configmap/healthcare-db-init created
```

`k8s/database/init.sql` मधील SQL:

```sql
CREATE TABLE IF NOT EXISTS patients (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0),
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Apply Kubernetes YAML

```bash
kubectl apply -f k8s/healthcare.yaml
```

Output:

```text
persistentvolumeclaim/postgres-pvc created
deployment.apps/postgres created
service/postgres created
deployment.apps/healthcare-app created
service/healthcare-app created
```

YAML मध्ये तुम्ही PVC, PostgreSQL Deployment/Service आणि Healthcare App Deployment/Service तयार केले.

## 6. Kubernetes verification – actual results

### Pods

पहिल्या तपासणीवेळी:

```text
healthcare-app-bffd4f5c5-tv9vs   0/1   Running
postgres-65cb74886f-2zbj6        0/1   ContainerCreating
```

ही startup अवस्था होती. नंतर final output:

```text
healthcare-app-bffd4f5c5-tv9vs   1/1   Running   0
postgres-65cb74886f-2zbj6        1/1   Running   0
```

Command:

```bash
kubectl get pods -n healthcare
```

### Deployments

```bash
kubectl get deployments -n healthcare
```

Actual output:

```text
NAME             READY   UP-TO-DATE   AVAILABLE
healthcare-app   1/1     1            1
postgres         1/1     1            1
```

### PVC

```bash
kubectl get pvc -n healthcare
```

Actual output:

```text
NAME         STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
postgres-pvc Bound    1Gi        RWO            standard
```

Meaning: PersistentVolumeClaim `Bound` झाला.

### All resources

```bash
kubectl get all -n healthcare
```

Actual relevant output:

```text
pod/healthcare-app-bffd4f5c5-tv9vs   1/1   Running   0
pod/postgres-65cb74886f-2zbj6        1/1   Running   0

service/healthcare-app   ClusterIP   10.96.44.79    <none>   3000/TCP
service/postgres         ClusterIP   10.96.162.138  <none>   5432/TCP

deployment.apps/healthcare-app   1/1   1   1
deployment.apps/postgres         1/1   1   1
```

### App logs

```bash
kubectl logs deployment/healthcare-app -n healthcare
```

Actual output:

```text
Healthcare app running on port 3000
```

## 7. Port-forward and API tests

### Port-forward

```bash
kubectl port-forward svc/healthcare-app 3001:3000 -n healthcare
```

Actual output:

```text
Forwarding from 127.0.0.1:3001 -> 3000
Forwarding from [::1]:3001 -> 3000
```

ही command चालू ठेवून दुसऱ्या terminal मधून curl commands चालवायच्या.

### Root API

```bash
curl http://localhost:3001/
```

Actual output:

```json
{"message":"Healthcare Management Application","status":"Running","version":"1.0.0"}
```

### Health API

```bash
curl http://localhost:3001/health
```

Actual output:

```json
{"status":"healthy","database":"connected"}
```

### POST patient

```bash
curl -X POST http://localhost:3001/patients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Vijay Magre",
    "age": 30,
    "email": "vijay.k8s@example.com"
  }'
```

Actual output:

```json
{"id":1,"name":"Vijay Magre","age":30,"email":"vijay.k8s@example.com","created_at":"2026-12-28T12:46:32.530Z"}
```

### GET patients

```bash
curl http://localhost:3001/patients
```

Actual output:

```json
[{"id":1,"name":"Vijay Magre","age":30,"email":"vijay.k8s@example.com","created_at":"2026-12-28T12:46:32.530Z"}]
```

Meaning: patient record insert आणि retrieve दोन्ही successful झाले.

## 8. Errors and warnings faced

### Error: localhost:3000 connection refused

Actual error:

```text
curl: (7) Failed to connect to localhost port 3000 after 0 ms:
Could not connect to server
```

त्या वेळी `docker ps -a` मध्ये app आणि database stopped होते:

```text
healthcare-app-app-1   Exited (137)
healthcare-test        Exited (137)
healthcare-app-db-1    Exited (0)
```

तुम्ही चालवलेले solution:

```bash
cd ~/healthcare-app
docker compose up -d
```

नंतर app आणि DB containers `Up` झाले आणि `/health` ने healthy/database connected दिले.

### Exit code 137

`Exited (137)` म्हणजे process ला SIGKILL signal मिळाला. OOM/memory pressure किंवा बाहेरून kill यापैकी कारण असू शकते. फक्त exit code वरून exact कारण ठरत नाही.

तपासण्यासाठी:

```bash
docker inspect healthcare-app-app-1 \
  --format 'OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}} Error={{.State.Error}}'
```

```bash
docker inspect healthcare-test \
  --format 'OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}} Error={{.State.Error}}'
```

### Docker credential warning

Docker ने `~/.docker/config.json` मध्ये credentials unencrypted असल्याची warning दिली. Login मात्र successful झाला. Credential helper वापरणे अधिक सुरक्षित.

### PostgreSQL initialization log

```text
PostgreSQL Database directory appears to contain a database;
Skipping initialization
```

याचा अर्थ data directory आधीपासून initialize आहे. हा स्वतःमध्ये error नाही. PostgreSQL init scripts साधारणपणे database पहिल्यांदा initialize होताना चालतात.

### Pod ContainerCreating

PostgreSQL pod पहिल्या check वेळी `ContainerCreating` होता. नंतर `1/1 Running` झाला.

## 9. Project directory – known structure

या संभाषणात दिसलेली structure:

```text
healthcare-app/
├── Dockerfile
├── docker-compose.yml
├── package.json
├── src/
│   ├── db.js
│   └── server.js
├── k8s/
│   ├── database/
│   │   └── init.sql
│   └── healthcare.yaml
└── terraform/
    └── ...
```

Actual current structure पाहण्यासाठी:

```bash
cd ~/healthcare-app
find . -maxdepth 3 -type f \
  -not -path './.git/*' \
  -not -path './node_modules/*' \
  -not -path './.terraform/*' | sort
```

## 10. Future use – command cheat sheet

### Docker commands

```bash
docker ps
docker ps -a
docker compose up -d
docker compose down
docker compose logs --tail=100 app
docker compose logs --tail=100 db
docker compose logs -f
docker images
docker system df
curl http://localhost:3000/health
```

**Data safety:** `docker compose down -v`, `docker volume prune` किंवा `docker system prune -a --volumes` वापरण्यापूर्वी काळजी घ्या. यामुळे database volume/data delete होऊ शकतो.

### AWS ECR commands

```bash
aws sts get-caller-identity

aws ecr get-login-password --region ap-south-1 \
| docker login --username AWS --password-stdin \
937934926018.dkr.ecr.ap-south-1.amazonaws.com

docker pull 937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17

aws ecr describe-repositories --region ap-south-1

aws ecr describe-images \
  --repository-name healthcare-app \
  --region ap-south-1
```

### Kind commands

```bash
kind get clusters
kind export kubeconfig --name healthcare-local

docker ps --filter "name=healthcare-local"

kind load docker-image \
937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:17 \
--name healthcare-local

docker exec healthcare-local-control-plane crictl images
```

### kubectl cluster commands

```bash
kubectl config current-context
kubectl cluster-info
kubectl get nodes -o wide
kubectl get pods -A
kubectl get events -n healthcare --sort-by=.metadata.creationTimestamp
```

### kubectl application commands

```bash
kubectl get all -n healthcare
kubectl get pods -n healthcare -o wide
kubectl get deployments -n healthcare
kubectl get services -n healthcare
kubectl get pvc -n healthcare

kubectl logs deployment/healthcare-app -n healthcare
kubectl logs deployment/postgres -n healthcare

kubectl describe deployment healthcare-app -n healthcare
kubectl describe deployment postgres -n healthcare

kubectl apply -f k8s/healthcare.yaml

kubectl rollout status deployment/healthcare-app -n healthcare
kubectl rollout restart deployment/healthcare-app -n healthcare

kubectl port-forward svc/healthcare-app 3001:3000 -n healthcare
```

### API test commands

```bash
curl http://localhost:3001/
curl http://localhost:3001/health
curl http://localhost:3001/patients
```

नवीन unique email वापरून patient create करा:

```bash
curl -X POST http://localhost:3001/patients \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Patient",
    "age": 28,
    "email": "test.patient01@example.com"
  }'
```

## 11. Troubleshooting quick reference

| Problem | Check command |
|---|---|
| App URL fail | `kubectl get pods -n healthcare` |
| App CrashLoopBackOff | `kubectl logs deployment/healthcare-app -n healthcare` |
| DB connection issue | `kubectl logs deployment/postgres -n healthcare` |
| PVC Pending | `kubectl describe pvc postgres-pvc -n healthcare` |
| ImagePullBackOff | `kubectl describe pod -n healthcare -l app=healthcare-app` |
| Port-forward issue | `kubectl get svc -n healthcare` |
| Node NotReady | `kubectl describe node healthcare-local-control-plane` |
| Kubernetes events | `kubectl get events -n healthcare --sort-by=.metadata.creationTimestamp` |
| Disk space | `df -h /` |
| Memory | `free -h` |

## 12. Completed work checklist

- [x] Docker application build/run practice
- [x] PostgreSQL database integration
- [x] Jenkins CI pipeline practice (previous project work)
- [x] Docker image ECR push practice (previous project work)
- [x] AWS ECR login
- [x] ECR image tag 17 pull
- [x] Kind cluster setup and start
- [x] kubectl context configuration
- [x] ECR image loaded into Kind node
- [x] Kubernetes namespace created
- [x] Kubernetes Secret created
- [x] Kubernetes ConfigMap created
- [x] PostgreSQL Deployment and Service
- [x] Healthcare App Deployment and Service
- [x] PersistentVolumeClaim Bound
- [x] App health check
- [x] Patient POST and GET API tests

## 13. Pending next milestones

- [ ] Jenkins-to-Kubernetes automatic CD pipeline
- [ ] Jenkins pipeline मध्ये image tag versioning
- [ ] Kubernetes rollout आणि rollback
- [ ] CPU/memory requests आणि limits
- [ ] Replicas आणि HPA autoscaling
- [ ] Ingress आणि TLS
- [ ] Prometheus + Grafana monitoring
- [ ] Centralized logging
- [ ] Kubernetes security hardening
- [ ] PostgreSQL backup/restore practice
- [ ] Same application AWS EKS वर deploy करणे

## 14. Final project status snapshot

```text
PROJECT             : Healthcare DevOps Application
APPLICATION         : Node.js + Express
DATABASE            : PostgreSQL 16
CONTAINER           : Docker
LOCAL ORCHESTRATION : Docker Compose
IMAGE REGISTRY      : Amazon ECR
KUBERNETES          : Kind v0.30.0
KIND NODE VERSION   : v1.34.0
NAMESPACE           : healthcare
IMAGE TAG           : 17

HEALTHCARE APP POD  : 1/1 Running
POSTGRES POD        : 1/1 Running
APP DEPLOYMENT      : 1/1 Available
DB DEPLOYMENT       : 1/1 Available
POSTGRES PVC        : 1Gi Bound

ROOT API            : PASS
HEALTH API          : PASS
DATABASE CONNECTION : PASS
PATIENT POST        : PASS
PATIENT GET         : PASS

LOCAL TEST URL      : http://localhost:3001
HEALTH URL          : http://localhost:3001/health
PATIENTS URL        : http://localhost:3001/patients

NEXT MILESTONE      : Jenkins CI/CD automatic Kubernetes deployment
```

**Healthcare DevOps Project Practice Record – 28 December 2026**

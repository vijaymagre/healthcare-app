# Healthcare DevOps Project -- Command History & Explanation

**Project:** Healthcare Management Application\
**Platform:** AWS EKS, Kubernetes, Docker, Amazon ECR\
**AWS Region:** `ap-south-1` (Mumbai)\
**EKS Cluster:** `healthcare-dev`\
**Working directory:** `~/healthcare-app`

------------------------------------------------------------------------

## 1. Inspect the application server

### Command

``` bash
cd ~/healthcare-app
cat src/server.js
```

### Explanation

-   `cd ~/healthcare-app` moves into the Healthcare application project
    directory.
-   `cat src/server.js` displays the Node.js application entry point.
-   The server code imports the Express app and starts listening on the
    configured port.
-   `0.0.0.0` allows the application to accept connections from outside
    the container, not only from localhost.

### Observed result

The server listens on port `3000` (unless `PORT` is set) and logs that
the Healthcare app is running.

------------------------------------------------------------------------

## 2. Inspect Docker Compose configuration

### Command

``` bash
cat docker-compose.yml
```

### Explanation

This displays the local Docker Compose services:

-   `db`: PostgreSQL database container.
-   `app`: Node.js Healthcare application container.
-   `ports`: publishes container ports to the host.
-   `volumes`: keeps PostgreSQL data in a Docker-managed volume.
-   `depends_on`: starts the database service before the app service,
    but does not by itself guarantee that PostgreSQL is ready to accept
    connections.

The application uses `DB_HOST=db`. The hostname `db` is the Docker
Compose service name and works inside the Compose network. In
Kubernetes, we will create a Kubernetes Service named `db` so the same
hostname can resolve there.

------------------------------------------------------------------------

## 3. Inspect application API and database use

### Command

``` bash
cat src/app.js
```

### Explanation

This file defines the Express API:

  Endpoint      Method   Purpose
  ------------- -------- --------------------------------------------------
  `/`           GET      Returns application name, status and version
  `/health`     GET      Checks whether PostgreSQL responds to `SELECT 1`
  `/patients`   POST     Inserts a patient record
  `/patients`   GET      Reads patient records ordered by ID

Important points:

-   `express.json()` parses JSON request bodies.
-   The `/health` endpoint checks database connectivity.
-   The POST endpoint validates `name`, `age`, and `email`.
-   Patient data is inserted using parameterized SQL values (`$1`, `$2`,
    `$3`), which is safer than building SQL with user input.
-   The API expects a PostgreSQL table named `patients`.

------------------------------------------------------------------------

## 4. Check Kubernetes StorageClass

### Command

``` bash
kubectl get storageclass
```

### Explanation

Lists StorageClasses available in the Kubernetes cluster. A StorageClass
describes how persistent disks are provisioned.

### Observed result

``` text
NAME   PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE
gp2    kubernetes.io/aws-ebs   Delete          WaitForFirstConsumer
```

-   `gp2` is an EBS-backed StorageClass.
-   `WaitForFirstConsumer` delays volume binding/provisioning until a
    Pod using the claim is scheduled.
-   `Delete` means the backing volume may be deleted when its
    PersistentVolume is deleted. This is important for data-retention
    planning.

**Important:** The presence of a StorageClass alone does not prove that
the EBS CSI driver is installed and working. We still need to check the
CSI driver before relying on dynamic EBS provisioning.

------------------------------------------------------------------------

## 5. Check EKS add-ons

### Command

``` bash
aws eks list-addons \
  --cluster-name healthcare-dev \
  --region ap-south-1
```

### Explanation

Lists managed add-ons registered with the EKS cluster.

### Observed result

``` json
{
  "addons": []
}
```

No EKS managed add-ons were listed. This output does not by itself prove
that no add-on components exist as self-managed Kubernetes resources.

------------------------------------------------------------------------

## 6. Check worker node and local Docker images

### Commands

``` bash
kubectl get nodes
docker images | grep healthcare-app
```

### Explanation

-   `kubectl get nodes` lists Kubernetes worker nodes and their
    readiness status.
-   `docker images` lists locally available Docker images.
-   `grep healthcare-app` filters the image list to entries whose names
    contain `healthcare-app`.

### Observed result

The EKS worker node was:

``` text
ip-10-0-1-136.ap-south-1.compute.internal   Ready
```

The local Docker image list included:

``` text
937934926018.dkr.ecr.ap-south-1.amazonaws.com/healthcare-app:1.0
healthcare-app-app:latest
healthcare-app:1.0
```

The ECR-tagged image is the image reference intended for the Kubernetes
application Deployment. The image was previously pushed to the ECR
repository `healthcare-app` with tag `1.0`.

------------------------------------------------------------------------

## 7. Inspect database connection configuration

### Command

``` bash
cat src/db.js
```

### Explanation

Displays the PostgreSQL connection pool configuration used by the
Node.js application.

The code reads these environment variables:

-   `DB_HOST`: database hostname; defaults to `localhost`.
-   `DB_PORT`: PostgreSQL port; defaults to `5432`.
-   `DB_NAME`: database name; defaults to `healthcare`.
-   `DB_USER`: database username; defaults to `appuser`.
-   `DB_PASSWORD`: database password.

For Kubernetes, we plan to configure the database Service hostname as
`db` and inject the password from a Kubernetes Secret. Do not store
production passwords directly in source code or commit them to Git.

------------------------------------------------------------------------

## 8. List source files

### Command

``` bash
cd ~/healthcare-app
ls -la src
```

### Explanation

-   `ls` lists directory contents.
-   `-l` displays detailed information such as permissions, owner, size
    and modification time.
-   `-a` includes hidden entries.
-   `src` is the source-code directory.

### Observed result

The directory contained:

``` text
app.js
db.js
routes/
server.js
```

There was no obvious database initialization SQL file in this directory.

------------------------------------------------------------------------

## 9. Search for patient table creation

### Command

``` bash
grep -RniE 'CREATE TABLE|patients|CREATE DATABASE' src
```

### Explanation

-   `grep` searches text.
-   `-R` searches recursively in the directory.
-   `-n` prints line numbers.
-   `-i` ignores uppercase/lowercase differences.
-   `-E` enables extended regular expressions.
-   The search checks for `CREATE TABLE`, `patients`, and
    `CREATE DATABASE`.

### Observed result

Matches were found in `src/app.js` for the patient API queries, but no
`CREATE TABLE` statement was found.

**Conclusion:** The application code uses a `patients` table, but the
search did not find code that creates it. We therefore prepared an SQL
initialization file.

------------------------------------------------------------------------

## 10. Create the Kubernetes database folder and SQL file

### Command

``` bash
cd ~/healthcare-app

mkdir -p k8s/database

cat > k8s/database/init.sql <<'EOF'
CREATE TABLE IF NOT EXISTS patients (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0),
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
EOF
```

### Explanation

-   `mkdir -p k8s/database` creates the directory path; `-p` avoids an
    error if it already exists.
-   `cat > ... <<'EOF'` writes the text between the two `EOF` markers
    into the SQL file.
-   `CREATE TABLE IF NOT EXISTS` creates the table only if it does not
    already exist.
-   `id SERIAL PRIMARY KEY` creates an auto-incrementing ID.
-   `name` is required.
-   `age` is required and must be greater than zero.
-   `email` is required and unique.
-   `created_at` defaults to the current timestamp.

### Verify the SQL file

``` bash
cat k8s/database/init.sql
```

The displayed SQL matched the file content created above.

**Important:** The PostgreSQL official container image runs
initialization scripts mounted under `/docker-entrypoint-initdb.d/` when
it initializes a new, empty database data directory. These scripts are
not automatically rerun every time an existing database container
starts.

------------------------------------------------------------------------

## 11. Create a Kubernetes Secret for the database password

### Command

``` bash
kubectl create secret generic healthcare-db-secret \
  --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 24)"
```

### Explanation

-   `openssl rand -hex 24` generates a random 24-byte value represented
    as hexadecimal text.
-   `$(...)` inserts the generated value into the command.
-   `kubectl create secret generic` creates a Kubernetes Secret.
-   The key inside the Secret is `POSTGRES_PASSWORD`.
-   The password is generated locally and is not printed by this
    command.

### Observed result

``` text
secret/healthcare-db-secret created
```

Do not print, paste, or commit the Secret value. Kubernetes Secrets are
base64-encoded in the standard API representation; base64 is not
encryption by itself. Use appropriate cluster access controls and
encryption-at-rest settings.

------------------------------------------------------------------------

## 12. Create a ConfigMap from the SQL initialization file

### Command

``` bash
kubectl create configmap healthcare-db-init \
  --from-file=init.sql=k8s/database/init.sql
```

### Explanation

-   `kubectl create configmap` creates a Kubernetes ConfigMap.
-   `healthcare-db-init` is the ConfigMap name.
-   `--from-file=init.sql=...` stores the SQL file in the ConfigMap
    under the key/file name `init.sql`.

### Observed result

``` text
configmap/healthcare-db-init created
```

The ConfigMap can later be mounted into the PostgreSQL container as an
initialization script.

------------------------------------------------------------------------

## 13. Verify Secret and ConfigMap

### Commands

``` bash
kubectl get secrets healthcare-db-secret
kubectl get configmap healthcare-db-init
```

### Explanation

These commands verify that the two Kubernetes resources exist.

### Observed result

``` text
NAME                   TYPE     DATA
healthcare-db-secret   Opaque   1

NAME                 DATA
healthcare-db-init   1
```

-   Secret type `Opaque` is a general-purpose Secret.
-   `DATA 1` means the Secret contains one key.
-   ConfigMap `DATA 1` means it contains one data entry, the SQL
    initialization file.

------------------------------------------------------------------------

## 14. Current project status

Based on the command outputs shared so far:

  Component                              Status
  -------------------------------------- -----------------
  Healthcare Node.js source              Inspected
  PostgreSQL connection settings         Inspected
  EKS cluster                            Existing
  EKS worker node                        `Ready`
  ECR image `healthcare-app:1.0`         Available
  `gp2` StorageClass                     Listed
  EKS managed add-ons                    None listed
  SQL initialization file                Created
  Kubernetes database Secret             Created
  Kubernetes database ConfigMap          Created
  PostgreSQL Deployment                  Not created yet
  PostgreSQL PersistentVolumeClaim       Not created yet
  PostgreSQL Service                     Not created yet
  Healthcare app Kubernetes Deployment   Not created yet

### Next checks

Before creating the PostgreSQL PersistentVolumeClaim, check whether the
EBS CSI driver is available:

``` bash
kubectl get csidrivers
kubectl get pods -n kube-system | grep -i ebs
```

If the EBS CSI driver is missing, configure it before relying on dynamic
EBS volume provisioning. Do not assume that the `gp2` StorageClass alone
is sufficient.

------------------------------------------------------------------------

## 15. Useful project commands

``` bash
# Show current Kubernetes context
kubectl config current-context

# Show all nodes
kubectl get nodes

# Show Pods in all namespaces
kubectl get pods -A

# Show StorageClasses
kubectl get storageclass

# Show Secrets (names and metadata only)
kubectl get secrets

# Show ConfigMaps
kubectl get configmaps

# Show EKS cluster status
aws eks describe-cluster \
  --name healthcare-dev \
  --region ap-south-1 \
  --query 'cluster.status' \
  --output text

# Show ECR images
aws ecr describe-images \
  --repository-name healthcare-app \
  --region ap-south-1 \
  --output table
```

**Safety reminder:** Avoid sharing database passwords, ECR login tokens,
AWS access keys, or other credentials in terminal screenshots or chat.

6. Current Public IP configure कर
तुझा current public IP बदलू शकतो. तो automatically घेण्यासाठी:
MY_IP=$(curl -4 -s https://checkip.amazonaws.com | tr -d '\n')

echo "$MY_IP"# healthcare-app

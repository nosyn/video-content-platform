Infrastructure options

Docker Compose (local):

- docker-compose up --build

Kubernetes:

- kubectl apply -f infra/k8s/secret.sample.yaml (edit values)
- kubectl apply -f infra/k8s/apis.yaml
- kubectl apply -f infra/k8s/web.yaml

Images placeholders use ghcr.io/yourorg; update to your registry.

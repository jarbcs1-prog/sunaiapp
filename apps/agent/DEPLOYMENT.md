# Deployment — Sunai Hospital Inbound Concierge

## Overview

The Sunai hospital inbound concierge is an Eve-based (v0.29.4) voice agent that answers inbound calls at the hospital's contact number(s), handles appointment booking, lab result retrieval, pediatric triage, insurance/decontare, supplier calls, wrong numbers and general inquiries — fully GDPR compliant.

It runs:
- **Locally** via Docker Compose (single machine, dev or small hospital)
- **On AWS** via ECS Fargate (production, multi-AZ, scalable)

All configuration lives in:
- `data/hospital.config.json` — hospital entity, departments, doctors, services, pricing, FAQ, GDPR block
- `data/pitches/inbound_scripts_json/healthcare/hospital-concierge.json` — call-type scripts and dialogue
- `schemas/intake/hospital.schema.json` — JSON schema for hospital config validation

## Prerequisites

- Docker + Docker Compose (local), or AWS account + ECS (cloud)
- `.env` file at repo root (copy `.env.example` and fill in values)
- At least one voice provider configured for live calls (VoIPstudio, Plivo, Twilio, Telnyx, Amazon Connect, Vapi, Nonoh SIP)
- At least one LLM provider (OpenRouter, Ollama, LM Studio, llama.cpp or OpenAI)
- STT: Deepgram API key, or local faster-whisper server (`bun run stt`)
- TTS: ElevenLabs or Cartesia API key (optional — Eve has built-in fallback)

## 1. Local deployment (Docker Compose)

```bash
# Copy environment template
cp .env.example .env
# Edit .env with your hospital details and provider keys

# Build and start
cd apps/agent
docker compose up --build

# Validate configuration
docker compose exec concierge bun run validate:intake

# View logs
docker compose logs -f concierge
```

The agent is reachable at `http://localhost:3000`. Eve routes inbound calls from your configured voice provider to this endpoint.

### Optional: local STT (offline transcription)

```bash
docker compose --profile stt up stt
```
Set `FASTER_WHISPER_URL=http://localhost:9000` in `.env`.

## 2. AWS deployment (ECS Fargate)

### 2.1 Prerequisites

- AWS CLI configured with appropriate permissions
- ECR repository created: `sunai-hospital-concierge`
- ECS cluster created (Fargate)
- VPC with subnets and security groups
- Application Load Balancer (optional, for HTTPS termination)

### 2.2 Build and push image

```bash
cd apps/agent
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com
docker build -t $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/sunai-hospital-concierge:latest .
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/sunai-hospital-concierge:latest
```

### 2.3 Register task definition

```bash
aws ecs register-task-definition \
  --cli-input-json file://aws-ecs-task-definition.json \
  --region $AWS_REGION
```

### 2.4 Create service

```bash
aws ecs create-service \
  --cluster $ECS_CLUSTER_NAME \
  --service-name sunai-concierge-service \
  --task-definition sunai-hospital-concierge \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$ECS_SUBNET_IDS],securityGroups=[$ECS_SECURITY_GROUP_IDS],assignPublicIp=ENABLED}" \
  --region $AWS_REGION
```

### 2.5 Environment variables

Set all variables from `.env.example` in the ECS task definition environment or via AWS Secrets Manager. Sensitive values (API keys, database URLs) should use Secrets Manager:

```bash
aws secretsmanager create-secret --name sunai/concierge/env --secret-string file://.env
```

Then reference the secret ARN in the task definition `secrets` field.

### 2.6 Health checks

The container exposes a healthcheck (`bun run validate:intake`) that validates all script payloads against their intake schemas. ECS will restart unhealthy tasks automatically.

## 3. Configuration reference

### hospital.config.json
Controls the hospital entity (name, address, phone, DPO email, privacy URL), departments, doctors (with availability), service catalog with concrete pricing, FAQ topics, intake slots, urgent keywords, insurance partners, and GDPR block.

### hospital-concierge.json
Controls call types (`patient_new`, `patient_returning`, `emergency_room`, `lab_results`, `supplier`, `third_party`, `wrong_number`, `general_caller`, `food_delivery`, `other`), each with dialogue steps, slots, and flexible slot extraction.

### intake-schema-registry.ts
Maps call types to intake schemas for validation. All hospital call types map to `hospital-intake`.

## 4. Validation

Run before every deployment:

```bash
cd apps/agent
bun run validate:intake        # validates all script example payloads
bun run check-types            # TypeScript type check
bun test                       # test suite
```

## 5. GDPR compliance

See `GDPR_COMPLIANCE.md` for the full compliance posture:
- Lawful basis per data category
- Data minimization and no-guessing rule
- Caller disclosure (transcription notice)
- 2555-day retention, 72-hour breach notification
- Data subject rights (access, rectification, erasure, portability, object)
- Special-category medical data safeguards (password-protected PDF results, explicit consent)
- Third-party processor DPAs
- DPO contact and supervisory authority

## 6. Adding a new hospital

To deploy for a different hospital:
1. Copy `.env.example` to `.env` and update `HOSPITAL_*` variables.
2. Edit `data/hospital.config.json` — change `entity.name`, `entity.address`, `entity.phone`, `entity.dpo_email`, `entity.privacy_url`, departments, doctors, services, pricing, FAQ, urgent keywords, GDPR block.
3. Edit `data/pitches/inbound_scripts_json/healthcare/hospital-concierge.json` — update `metadata.hospital`, spelling alphabet if different, dialogue texts if needed.
4. Re-run `bun run validate:intake`.

## 7. Support and maintenance

- Logs: CloudWatch Logs (AWS) or `docker compose logs` (local)
- Metrics: ECS CloudWatch metrics; custom call analytics via `apps/agent/test/call-analytics.integration.spec.ts`
- Updates: rebuild image, push to ECR, update ECS service to force new deployment
- Rollback: ECS service rollback to previous task definition revision

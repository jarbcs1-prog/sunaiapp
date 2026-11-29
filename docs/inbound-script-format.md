# Inbound Call Script JSON Format

This document describes the JSON format for inbound call scripts, converted from the original Markdown format in `apps/agent/data/pitches/inbound_scripts/`.

## Overview

Each script is stored as a JSON file under `apps/agent/data/pitches/inbound_scripts_json/{industry}/{call_type}.json`.

The JSON format provides:

- Structured metadata
- Parsed call phases with dialogue
- Mapped intake schema for validation
- CRM field mappings
- Validated example payloads

## JSON Structure

```json
{
  "metadata": {
    "industry": "saas",
    "call_type": "appointment_booking",
    "agent": "Alex",
    "agency": "Raw Ideas",
    "language": "ro",
    "generated": "2026-11-13",
    "schema_version": "intake/v1",
    "intake_schema": "appointment-request",
    "crm_mapping": { ... },
    "example_payload": { ... }
  },
  "script_structure": {
    "phases": [
      {
        "id": "phase-1",
        "title": "Welcome & Booking Intent",
        "objective": "Identify the appointment or service the caller needs",
        "dialogue": [
          "Alex: \"Vă mulțumim că ați contactat Raw Ideas. Are you looking to make a new appointment...\"",
          "Alex: \"De ce tip de programare sau serviciu aveți nevoie?\""
        ]
      }
    ]
  },
  "intake_schema": "appointment-request",
  "crm_mapping": {
    "contact.name": "Caller name/organization",
    "contact.phone": "Callback details.phone",
    "action": "Need/requested outcome",
    ...
  },
  "example_payload": {
    "contact": { ... },
    "action": "book",
    "requested_slot": { ... },
    "intake_status": "complete"
  }
}
```

## Fields

### Metadata

| Field             | Type   | Description                                                     |
| ----------------- | ------ | --------------------------------------------------------------- |
| `industry`        | string | Industry vertical (e.g., `saas`, `home_services`, `healthcare`) |
| `call_type`       | string | Call type (e.g., `appointment_booking`, `service_consultation`) |
| `agent`           | string | AI agent name                                                   |
| `agency`          | string | Agency name                                                     |
| `language`        | string | ISO language code                                               |
| `generated`       | string | ISO date of generation                                          |
| `schema_version`  | string | Intake schema version                                           |
| `intake_schema`   | string | Intake schema identifier                                        |
| `crm_mapping`     | object | Maps schema fields to CRM fields                                |
| `example_payload` | object | Valid intake payload example                                    |

### Script Structure

| Field                | Type   | Description          |
| -------------------- | ------ | -------------------- |
| `phases`             | array  | Ordered call phases  |
| `phases[].id`        | string | Phase identifier     |
| `phases[].title`     | string | Phase title          |
| `phases[].objective` | string | Phase objective      |
| `phases[].dialogue`  | array  | Agent dialogue lines |

### CRM Mapping

Maps intake schema field paths (dot notation) to script CRM outcome field names:

```json
{
	"contact.name": "Caller name/organization",
	"contact.phone": "Callback details.phone",
	"action": "Need/requested outcome"
}
```

### Example Payload

A valid intake-schemas payload matching the `intake_schema`. Used for testing and validation.

## Call Type → Intake Schema Mapping

| Call Type              | Intake Schema          | Description                                           |
| ---------------------- | ---------------------- | ----------------------------------------------------- |
| `appointment_booking`  | `appointment-request`  | Book/reschedule/cancel appointments                   |
| `service_consultation` | `home-service-quote`   | Service consultation & quotes                         |
| `pricing_request`      | `home-service-quote`   | Pricing inquiries                                     |
| `complaint_recovery`   | `emergency-escalation` | Complaints requiring escalation                       |
| `new_inquiry`          | `crm-handoff`          | New lead with `intake` as `appointment-request`       |
| `lead_qualification`   | `crm-handoff`          | Qualified lead with `intake` as `appointment-request` |
| `existing_customer`    | `missed-call-followup` | Follow-up for existing customers                      |
| `after_hours_callback` | `missed-call-followup` | After-hours messages                                  |

## Industries

Supported industries (10):

- `saas`
- `real_estate`
- `manufacturing`
- `legal`
- `hospitality`
- `home_services`
- `healthcare`
- `financial_services`
- `education`
- `ecommerce`
- `agency`

## Validation

Run validation for all scripts and examples:

```bash
cd apps/agent
bun run validate:intake
```

This validates:

1. All 8 intake-schemas example payloads
2. All 88 converted script example payloads

## Conversion

To re-convert scripts from Markdown:

```bash
cd apps/agent
bun run convert:scripts
```

The conversion script is at `scripts/convert-scripts.mjs`.

## Schema References

The intake schemas are located at:

- `apps/agent/schemas/intake/*.schema.json`

Originally from: https://github.com/KaiCalls/intake-schemas

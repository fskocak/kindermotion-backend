# KinderMotion Event Contracts v1

This directory contains the source-of-truth event contracts for KinderMotion inference-to-backend communication.

## Purpose

These schemas define the versioned JSON event format used between:
- `kindermotion-training-service` as the producer
- `kindermotion-backend` as the authoritative consumer and control plane

The frontend is not a direct consumer of these contracts.

## Ownership

The backend repository is the source of truth for event contracts.
Producers and future inference runtimes must conform to the schemas defined here.

## Transport

The initial transport is HTTP + JSON.
The envelope and payload design are intentionally transport-neutral so the same contracts can later move to a broker without breaking producer or consumer semantics.

## Versioning

`eventVersion` is currently fixed to `v1`.

Rules:
- Backward-compatible additions may be introduced within `v1` only if they do not break existing consumers.
- Any breaking change must use a new version such as `v2`.
- Producers must send the version explicitly.
- Consumers must validate the version explicitly.

## Event Identity

There are two distinct identifiers in this contract:

- `eventId`
  - Technical event identifier.
  - Used for transport-level idempotency and duplicate detection.
- Semantic keys inside payloads such as `candidateKey`, `summaryKey`, `recordingKey`, and `snapshotKey`
  - Used for domain-level deduplication and state reconciliation.

Both should be used by consumers.

## How To Use These Schemas

- Validate the full event document against the event-specific schema.
- Do not validate only the payload in isolation.
- Use the example files in `examples/` as valid sample payloads for local producer and consumer testing.
- Treat these files as contract artifacts, not backend-only implementation details.

## Guardrails

These contracts intentionally exclude:
- student identity fields
- facial recognition or biometric fields
- voice or audio fields
- subjective behavioral labels
- free-form pedagogical judgments

Only neutral metrics and machine-operational data are allowed.

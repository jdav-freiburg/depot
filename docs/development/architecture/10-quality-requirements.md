---
sidebar_position: 10
title: 10. Quality Requirements
---

# 10. Quality Requirements

<details>
<summary>arc42 guidance</summary>

- Quality tree + concrete, measurable quality scenarios
- Refines quality goals from section 1.2

</details>

## 10.1 Quality Tree

```mermaid
flowchart LR
  Q[Quality]
  Q --> T[Traceability]
  Q --> M[Maintainability]
  Q --> U[Usability]
  Q --> S[Security]
  Q --> O[Operability]
  T --> T1[Audit log for changes]
  T --> T2[Inspection history per item]
  M --> M1[Typed models + tests]
  M --> M2[Onboarding via docs]
  S --> S1[Role-based access]
  O --> O1[One-command deployment]
```

## 10.2 Quality Scenarios

| ID | Quality         | Scenario                                                                             |
| -- | --------------- | ------------------------------------------------------------------------------------ |
| Q1 | Traceability    | PSA team changes item condition → changelog entry with user, comment, diff           |
| Q2 | Traceability    | Auditor requests inspection history of an item → available completely                |
| Q3 | Maintainability | New volunteer → local dev setup running within 1 hour                                |
| Q4 | Security        | User without manager role calls manager endpoint → 403                               |
| Q5 | Operability     | New version → deployed via image pull + compose restart                              |
| Q6 | Usability       | Handout at device via reservation code in under 1 min (dropped for now, see ADR-009) |

:::info[TODO]

- Refine + agree on scenarios, add measurable targets

:::

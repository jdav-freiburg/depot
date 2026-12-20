---
sidebar_position: 1
title: 1. Introduction and Goals
---

# 1. Introduction and Goals

<details>
<summary>arc42 guidance</summary>

- Requirements + driving forces for the architecture
- Top 3–5 quality goals
- Stakeholders + their expectations

</details>

## 1.1 Requirements Overview

- PSA (personal protective equipment) management + reservation system for JDAV Freiburg
- Core features
  - Items: inventory of equipment, external ID, condition, lendable flag
  - Item groups: hierarchical grouping (tree), PSA category, lifespan / usage span, ID prefix
  - Storage locations: where items are stored, optional map asset
  - Tags: free labeling of items, color
  - Reservations: team / private / external, link items to reservation, borrow + return tracking
  - Inspection reports: report profiles + report elements, condition per inspection
  - Assets: images, manuals (GAL), datasheets, inspection instructions, maps, service certificates
  - Announcements / news: pinned, expiring entries
  - Change log: audit trail for changes on objects
  - Mail notifications: return reminders, item problems, reservation changes
  - Device access: self-service via reservation code at a terminal device (dropped for now, see ADR-009)

## 1.2 Quality Goals

| Prio | Quality goal    | Motivation                                                          |
| ---- | --------------- | ------------------------------------------------------------------- |
| 1    | Traceability    | PSA regulations → who changed / inspected what and when             |
| 2    | Maintainability | volunteer project, changing contributors                            |
| 3    | Usability       | non-technical users, quick reservation + handout                    |
| 4    | Security        | personal data, role-based access via central SSO                    |
| 5    | Operability     | low-cost self-hosting, simple docker deployment                     |

:::info TODO

- Validate / reprioritize quality goals with the team

:::

## 1.3 Stakeholders

| Role                | Expectations                                                     |
| ------------------- | ---------------------------------------------------------------- |
| Members / users     | browse items, create + manage own reservations                   |
| PSA team (manager)  | manage items, groups, inspections, handout + return              |
| Admins              | user / role management (via IdP), operations, configuration     |
| Developers          | understandable codebase, local dev setup, docs                  |
| JDAV Freiburg board | legally compliant PSA documentation                              |

---
sidebar_position: 12
title: 12. Glossary
---

# 12. Glossary

<details>
<summary>arc42 guidance</summary>

- Important domain + technical terms
- Shared vocabulary for stakeholders

</details>

| Term                      | Definition                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| PSA                       | Persönliche Schutzausrüstung – personal protective equipment                                       |
| PSA category              | regulatory category of PSA (`cat_1` … `cat_3`)                                                     |
| PSA team                  | volunteers managing equipment, role `manager`                                                      |
| Handout                   | role `handout`: hand out + take back items, read all reservations                                  |
| Item                      | single physical piece of equipment, identified by external ID                                      |
| External ID               | human-readable item ID, `[<id_prefix>-<n>]` from item group                                        |
| Item group                | group of similar items, tree structure, shared properties                                          |
| Enforce exact item        | user must reserve a specific item instead of any item of the group                                 |
| Storage location          | place where items are stored                                                                       |
| Ausgabepflichtig          | storage location requiring handout by PSA team                                                     |
| Tag                       | free label for items                                                                               |
| Reservation               | booking of items for a time span (team / private / external)                                       |
| Reservation link          | item ↔ reservation incl. borrow / return info                                                      |
| Reservation code          | numeric code used for device self-service (dropped for now, see ADR-009)                           |
| Inventur                  | stocktaking, reservation state                                                                     |
| Condition                 | item state: `good`, `monitor`, `repair`, `gone`                                                    |
| Report profile            | versioned checklist template for inspections                                                       |
| Report element            | single check item of a report profile                                                              |
| Inspection report         | result of an item inspection                                                                       |
| External service          | inspection / maintenance by external contractor                                                    |
| Asset                     | file attached to items / locations (image, manual, datasheet, …)                                   |
| Visibility                | per asset: `member` (all logged-in users) or `internal` (needs `asset:read_internal`)              |
| Reference                 | link keeping an asset alive: item link or storage location map; computed, not stored               |
| Recycle bin               | assets with `deleted_at`; restorable until purged after `bin_retention_days`                       |
| Grace period              | `unreferenced_grace_hours`: time a new / released asset may stay unreferenced before it is binned  |
| Replaced file             | previous file of an asset after `PUT /asset/{id}/file`; restorable, only the last one is kept      |
| GAL                       | Gebrauchsanleitung – user manual                                                                   |
| Announcement / news entry | message shown to users                                                                             |
| Changelog                 | audit log of object changes                                                                        |
| Permission                | `resource:action` right (e.g. `item:edit`), granted by roles in code, checked by `require(...)`    |
| Role                      | IdP-assigned group (`handout`, `manager`, `admin`), mapped to permissions in `auth/permissions.py` |
| `CurrentUser`             | request-scoped user from token claims: id, name, email, roles, teams, permissions                  |
| User directory            | IdP-neutral lookup of user data (`UserDirectory`), implemented by Authentik API                    |
| Dev image tag             | `<branch>-devauth`: Docker image with simulated auth (`devtools`), never prod                      |
| IdP                       | identity provider (Authentik)                                                                      |

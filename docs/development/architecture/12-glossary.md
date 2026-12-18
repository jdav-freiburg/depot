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

| Term                        | Definition                                                                    |
| --------------------------- | ----------------------------------------------------------------------------- |
| PSA                         | Persönliche Schutzausrüstung – personal protective equipment                  |
| PSA category                | regulatory category of PSA (`cat_1` … `cat_3`)                                |
| PSA team                    | volunteers managing equipment, role `manager`                                 |
| Item                        | single physical piece of equipment, identified by external ID                 |
| External ID                 | human-readable item ID, `[<id_prefix>-<n>]` from item group                   |
| Item group                  | group of similar items, tree structure, shared properties                     |
| Enforce exact item          | user must reserve a specific item instead of any item of the group            |
| Storage location            | place where items are stored                                                  |
| Ausgabepflichtig            | storage location requiring handout by PSA team                                |
| Tag                         | free label for items                                                          |
| Reservation                 | booking of items for a time span (team / private / external)                  |
| Reservation link            | item ↔ reservation incl. borrow / return info                                 |
| Reservation code            | numeric code used for device self-service                                     |
| Inventur                    | stocktaking, reservation state                                                |
| Condition                   | item state: `good`, `monitor`, `repair`, `gone`                               |
| Report profile              | versioned checklist template for inspections                                  |
| Report element              | single check item of a report profile                                         |
| Inspection report           | result of an item inspection                                                  |
| External service            | inspection / maintenance by external contractor                               |
| Asset                       | file attached to items / locations (image, manual, datasheet, …)              |
| GAL                         | Gebrauchsanleitung – user manual                                              |
| Announcement / news entry   | message shown to users                                                        |
| Changelog                   | audit log of object changes                                                   |
| Device                      | handout terminal authenticated via device API key                             |
| IdP                         | identity provider, JDAV Freiburg SSO                                          |

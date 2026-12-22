# Spec Delta

## Purpose

Lets a visitor swap From and To on the flight and train search forms in one click.

## ADDED Requirements

### Requirement: Swap button
The Flights and Trains tabs of the travel search form SHALL show an icon button between the From and To fields, labelled "Swap From and To" for assistive technology and as a tooltip. It SHALL be disabled while both From and To are empty. The Stays tab SHALL NOT show it.

#### Scenario: Button shown
- **WHEN** the visitor opens the Flights or Trains tab
- **THEN** a "Swap From and To" button is shown between From and To

#### Scenario: Both empty
- **WHEN** From and To are both empty
- **THEN** the swap button is disabled

### Requirement: Swapping places
Selecting the swap button SHALL exchange the From and To place text and the suggestions they were picked from. It SHALL leave every other field unchanged.

#### Scenario: Train places
- **WHEN** From is "Berlin" and To is "Amsterdam" on the Trains tab and the visitor selects the swap button
- **THEN** From is "Amsterdam" and To is "Berlin"

#### Scenario: One side empty
- **WHEN** From is "Berlin", To is empty, and the visitor selects the swap button
- **THEN** From is empty and To is "Berlin"

### Requirement: Swapping airport codes
On flights, selecting the swap button SHALL exchange the two airport codes together with how each was set, so a code moves with its place and automatic airport filling does not replace it.

#### Scenario: Codes follow their places
- **WHEN** From is "Berlin" with code BER and To is "Amsterdam" with code AMS, and the visitor selects the swap button
- **THEN** From is "Amsterdam" with AMS and To is "Berlin" with BER, and the codes stay so after automatic filling runs

### Requirement: Errors after a swap
After a swap, From, To and code fields that were already showing an error SHALL be checked again. Fields that were not showing an error SHALL NOT start showing one because of the swap.

#### Scenario: Stale error cleared
- **WHEN** To shows "required" because it is empty, From is "Berlin", and the visitor selects the swap button
- **THEN** To is "Berlin" and its error is gone, and From, now empty, shows no new error

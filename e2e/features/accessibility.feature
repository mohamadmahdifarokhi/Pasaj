# language: en
@ui @a11y
Feature: Accessibility audits per surface
  As a user relying on assistive technology
  I want every Public_Surface and Dashboard route to be free of accessibility
  violations
  So that I can use the platform without barriers

  # Implements UI/UX Overhaul task 11.6 — axe-core accessibility audits per
  # surface, gating CI on zero violations. Validates Requirements 10.2 (logical
  # Tab order / interactive reachability), 10.4 (text + UI contrast), 10.5
  # (image alt text), and 10.9 (state not conveyed by color alone).
  # Design: Testing Strategy → Axe-core a11y audits.
  #
  # Each audit is scoped to the WCAG 2.0/2.1 A and AA rule set (see
  # support/axe.ts). The authenticated Dashboard routes are seeded via the
  # shared fakeLogin helper before navigation.

  @smoke
  Scenario Outline: Public surface has no accessibility violations
    Given I open the "<path>" page
    Then the page should have no accessibility violations

    Examples:
      | path      |
      | /         |
      | /products |
      | /pricing  |
      | /help     |
      | /contact  |
      | /terms    |
      | /privacy  |
      | /login    |
      | /register |
      | /claim    |

  Scenario: Representative storefront has no accessibility violations
    Given I open the "/test-shop" page
    Then the page should have no accessibility violations

  Scenario Outline: Dashboard route has no accessibility violations
    Given I am logged in as a regular user
    When I open the "<path>" page
    Then the page should have no accessibility violations

    Examples:
      | path                 |
      | /dashboard           |
      | /dashboard/content   |
      | /dashboard/products  |
      | /dashboard/analytics |
      | /dashboard/instagram |
      | /dashboard/branding  |
      | /dashboard/wallet    |

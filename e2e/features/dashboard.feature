# language: en
@ui @dashboard
Feature: User dashboard
  A logged-in user can navigate the dashboard and all of its pages

  Background:
    Given I am logged in as a regular user

  @smoke
  Scenario: Dashboard home shows welcome and stat cards
    When I open the "/dashboard" page
    Then I should see the dashboard navigation
    And I should see the text "خوش آمدید"
    And I should see 4 stat cards

  Scenario: Dashboard nav links are all present
    When I open the "/dashboard" page
    Then the dashboard nav should contain the links:
      | داشبورد   |
      | محتوا     |
      | محصولات   |
      | آمار      |
      | اینستاگرام |
      | برند      |
      | کیف پول   |

  Scenario Outline: Each dashboard page loads with the shared nav and no crash
    When I open the "<path>" page
    Then I should see the dashboard navigation
    And the page should not show a runtime error

    Examples:
      | path                    |
      | /dashboard              |
      | /dashboard/content      |
      | /dashboard/products     |
      | /dashboard/analytics    |
      | /dashboard/instagram    |
      | /dashboard/branding     |
      | /dashboard/wallet       |

  Scenario: Products page lets you open the create form
    When I open the "/dashboard/products" page
    Then I should see the text "محصولات"
    When I click the button "+ افزودن محصول"
    Then I should see the text "محصول جدید"

  Scenario: Analytics page shows header and period selector
    When I open the "/dashboard/analytics" page
    Then I should see the text "آمار و گزارش‌ها"
    And I should see the dashboard navigation

  Scenario: Wallet page keeps the dashboard header and shows balance
    When I open the "/dashboard/wallet" page
    Then I should see the dashboard navigation
    And I should see the text "کیف پول"
    And I should see the text "شارژ کیف پول"

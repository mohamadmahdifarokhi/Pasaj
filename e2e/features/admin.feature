# language: en
@ui @admin
Feature: Admin panel
  An admin can access the panel, use the sidebar, and open each section

  Background:
    Given I am logged in as an admin

  @smoke
  Scenario: Admin dashboard renders with sidebar
    When I open the "/admin" page
    Then I should see the admin sidebar
    And I should see the text "داشبورد مدیریت"

  Scenario: Admin sidebar contains the working links
    When I open the "/admin" page
    Then the admin sidebar should contain the links:
      | داشبورد       |
      | تایید اینستاگرام |
      | مدیریت محتوا   |
      | قیمت‌گذاری     |

  Scenario: Sidebar stays visible while content scrolls (sticky)
    When I open the "/admin" page
    And I scroll the page down by 600 pixels
    Then the admin sidebar should still be visible

  Scenario Outline: Each admin section opens from the sidebar
    When I open the "/admin" page
    And I click the admin sidebar link "<label>"
    Then the URL should contain "<path>"
    And I should see the admin sidebar

    Examples:
      | label           | path                    |
      | تایید اینستاگرام | /admin/instagram-verify |
      | مدیریت محتوا     | /admin/moderation       |
      | قیمت‌گذاری       | /admin/pricing          |

  Scenario: Admin moderation page renders dark themed
    When I open the "/admin/moderation" page
    Then I should see the text "مدیریت محتوا"
    And the page background should be dark

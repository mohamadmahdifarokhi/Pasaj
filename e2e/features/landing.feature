# language: en
@ui @landing
Feature: Landing / Explore page
  As a visitor
  I want to browse the colorful explore page
  So that I can discover content and shops

  Background:
    Given I open the home page

  @smoke
  Scenario: Home page loads with branding and hero
    Then the page title should contain "پاساژ"
    And I should see the text "کشف کن، عاشق شو، خرید کن"
    And I should see the top navigation bar
    And I should see a "ورود" link

  Scenario: Category chips are visible and clickable
    Then I should see the text "الکترونیک"
    When I click the category chip "پوشاک"
    Then the URL should contain "cat="

  Scenario: Search box filters content
    When I type "test" into the explore search box
    And I press Enter in the explore search box
    Then the URL should contain "q="

  Scenario: Explore grid renders media items
    Then I should see at least 1 content card

  Scenario: Footer is present
    Then I should see the text "تمامی حقوق محفوظ است"

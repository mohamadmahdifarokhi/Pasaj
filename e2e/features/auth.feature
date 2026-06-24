# language: en
@ui @auth
Feature: Authentication pages
  Users can reach the login and registration pages and see validation

  @smoke
  Scenario: Login page renders
    Given I open the "/login" page
    Then I should see the text "ورود به حساب کاربری"
    And I should see an input with placeholder "example@email.com"
    And I should see a submit button with text "ورود"

  Scenario: Login shows an error with invalid credentials
    Given I open the "/login" page
    When I fill the email field with "nobody@example.com"
    And I fill the password field with "wrongpass123"
    And I submit the login form
    Then I should eventually see an error message

  Scenario: Register page renders all fields
    Given I open the "/register" page
    Then I should see the text "ایجاد حساب کاربری"
    And I should see an input with placeholder "09xxxxxxxxx"
    And I should see a submit button with text "ثبت‌نام"

  Scenario: Register validates short password
    Given I open the "/register" page
    When I fill the email field with "newuser@example.com"
    And I fill the phone field with "09120000000"
    And I fill the password field with "123"
    And I submit the register form
    Then I should eventually see an error message

  Scenario: Navigate from login to register
    Given I open the "/login" page
    When I click the "ثبت‌نام" link
    Then the URL should contain "/register"

  @smoke
  Scenario: Admin login page renders with restricted badge
    Given I open the "/admin/login" page
    Then I should see the text "ورود به پنل مدیریت"
    And I should see the text "دسترسی محدود"

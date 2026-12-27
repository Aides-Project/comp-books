# Offline native previews

Set AIDES_DESKTOP to an absolute path to an isolated debug AidesDesktop. Run
`node "$AIDES_COMPONENT_CLI" preview component views/shelf.json normal test/fixtures/shelf.json en`.
Repeat each page in English and zh-Hans with normal, empty, error and denied states.
Use `-` instead of a fixture for the latter three states.
For Now reading append `--size small`, `--size medium` or `--size large`.
Also try normal without a fixture to check the built-in fictional shelf at each size
(one, two or three titles respectively).

| Entry | Normal fixture | Expected content |
| --- | --- | --- |
| views/shelf.json | test/fixtures/shelf.json | Two editions, one with no ISBN. Review forms initialize from the selected row. |
| widgets/current.json | test/fixtures/current.json | One active title and its edit time, without notes. |
| views/openlibrary.json | - | Idle title search. Confirm lookup projection separately with the lookup cases. |
| views/googlebooks.json | - | Idle public query. Use the search case for the action output. |
| views/googlebookslibrary.json | - | Idle personal shelf selection. Use shelves, volumes, review, add and remove cases for action outputs. |

The provider pages have no automatic reads. The desktop preview does not dispatch
any actions. Use synthetic responses in contracts.json and the matching server
adapter tests to check results and denial paths. Never enter credentials in
a preview. host.json and widget-host.json are separate CLI isolated install
cases. Neither is a rendering fixture.

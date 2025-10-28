=== Copy Paste Tools for Advanced Custom Fields ===
Contributors: Andrew Isakov (aka andrewrccg)
Tags: acf, advanced custom fields, copy, paste, blocks
Requires at least: 5.0
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Adds copy, paste, and clear buttons for ACF blocks in the WordPress editor. Supports full and partial copying, including nested repeater fields and media uploads.

== Description ==

Copy Paste Tools for ACF adds intuitive copy, paste, and clear functionality directly in the WordPress editor for enhanced ACF workflow.

**Key Features:**

* **Copy & Paste ACF Blocks**: Easily copy entire ACF blocks or individual field groups
* **Full & Partial Copying**: Choose between copying everything (including media) or excluding media files
* **Nested Repeater Support**: Handles complex nested repeater fields with multiple levels
* **Media Field Support**: Copy and paste images, galleries, and file uploads
* **Cross-Site Compatibility**: Copy blocks between different WordPress sites
* **One-Click Clear**: Clear all field values with automatic confirmation handling
* **Smart Validation**: Intelligent field matching for safe pasting

**Perfect for:**
* Content managers working with repetitive ACF blocks
* Developers testing ACF field configurations
* Teams sharing ACF block templates across sites
* Anyone who frequently creates similar content structures

The plugin integrates seamlessly with ACF's existing interface, adding a clean toolbar with four buttons: Copy (Full), Copy (Partial), Paste, and Clear.

== Installation ==

1. Upload the plugin files to the `/wp-content/plugins/copy-paste-tools-for-acf` directory, or install the plugin through the WordPress plugins screen directly.
2. Activate the plugin through the 'Plugins' screen in WordPress.
3. The copy/paste buttons will automatically appear on ACF blocks in the WordPress editor.

**Requirements:**
* Advanced Custom Fields (ACF) plugin must be installed and activated
* WordPress 5.0 or higher
* PHP 7.4 or higher

== Frequently Asked Questions ==

= Do I need ACF Pro? =

Yes, this plugin requires Advanced Custom Fields (ACF) Pro as it uses ACF's JavaScript API for advanced field handling.

= Does it work with nested repeater fields? =

Yes! The plugin fully supports nested repeater fields with unlimited levels of nesting.

= Can I copy between different WordPress sites? =

Yes, the plugin supports cross-site copying using the system clipboard. Both sites need to have the plugin installed.

= What's the difference between full and partial copy? =

Full copy includes all fields including media uploads (images, files, galleries). Partial copy excludes media files but copies all text and other field types.

= Will it overwrite existing content? =

No, the plugin adds content to existing fields rather than replacing them, preserving your current data.

= Does it work with all ACF field types? =

The plugin supports most ACF field types including text, textarea, select, checkbox, repeater, flexible content, group, image, gallery, and file fields.

== Screenshots ==

1. ACF block with copy/paste toolbar showing four buttons: Copy (Full), Copy (Partial), Paste, and Clear

== Changelog ==

= 1.2.1 =
* Changed slug and naming --> copy-paste-tools-for-acf

= 1.2.0 =
* Added internationalization (i18n) support
* Added Ukrainian and English translations
* Improved localization for all user interface elements
* Enhanced accessibility with proper text domains
* Updated plugin structure for WordPress.org standards

= 1.1.0 =
* Added support for media field copying and pasting
* Improved nested repeater field handling
* Added cross-site copy/paste functionality
* Enhanced field validation and error handling
* Fixed visual updates for media fields after pasting
* Added partial copy mode (excluding media files)
* Improved DOM manipulation for better compatibility

= 1.0.0 =
* Initial release
* Basic copy/paste functionality for ACF blocks
* Support for simple field types
* Clear block functionality

== Upgrade Notice ==

= 1.1.0 =
Major update with media field support and improved functionality. Recommended for all users.

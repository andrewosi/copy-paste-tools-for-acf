<?php
/*
Plugin Name: Copy Paste Tools for Advanced Custom Fields
Plugin URI: https://github.com/andrewosi/copy-paste-tools-for-acf
Description: Adds copy, paste, and clear buttons for ACF blocks in the WordPress editor. Supports full and partial copying, including nested repeater fields and media uploads. Perfect for content managers and developers working with repetitive ACF blocks.
Version: 1.2.1
Requires at least: 5.0
Tested up to: 6.8
Requires PHP: 7.4
Author: Andrew Isakov and Brat
Author URI: https://github.com/andrewosi
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: copy-paste-tools-for-acf
Domain Path: /languages

Copy Paste Tools for Advanced Custom Fields is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 2 of the License, or
any later version.

Copy Paste Tools for Advanced Custom Fields is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU General Public License for more details.
*/

// Prevent direct access
if (!defined('ABSPATH')) {
	exit;
}

/**
 * Main Copy Paste Tools for Advanced Custom Fields class
 * 
 * Handles plugin initialization and asset loading for the WordPress admin area.
 * Provides copy, paste, and clear functionality for ACF blocks.
 */
class Copy_Paste_Tools_For_ACF {
	
	/**
	 * Plugin version
	 */
	const VERSION = '1.2.0';

	/**
	 * Constructor - Initialize the plugin
	 */
	public function __construct() {
		add_action('admin_enqueue_scripts', [$this, 'enqueue_admin_assets']);
	}

	/**
	 * Enqueue admin scripts and styles
	 * 
	 * @param string $hook_suffix Current admin page hook suffix
	 */
	public function enqueue_admin_assets($hook_suffix) {
		// Get current screen object
		$screen = function_exists('get_current_screen') ? get_current_screen() : null;
		if (!$screen) {
			return;
		}

		// Only load on allowed admin pages
		$allowed = in_array($screen->base, [
			'post',      // Edit post/page
			'edit',      // Post listing
			'term',      // Edit taxonomy term
			'user-edit', // Edit user
			'profile',   // User profile
		], true);

		if (!$allowed) {
			return;
		}

		// Register and enqueue JavaScript
		wp_register_script(
			'copy-paste-tools-for-acf-admin',
			plugins_url('assets/admin.js', __FILE__),
			['jquery', 'acf-input'], // Dependencies: jQuery and ACF input
			self::VERSION,
			true // Load in footer
		);

		// Localize script with plugin settings and translations
		wp_localize_script('copy-paste-tools-for-acf-admin', 'COPY_PASTE_TOOLS_FOR_ACF_SETTINGS', [
			'plugin' => 'copy-paste-tools-for-acf',
			'version' => self::VERSION,
			'i18n' => [
				'copyFull' => __('Copy (Full)', 'copy-paste-tools-for-acf'),
				'copyPartial' => __('Copy (Partial)', 'copy-paste-tools-for-acf'),
				'paste' => __('Paste', 'copy-paste-tools-for-acf'),
				'clear' => __('Clear', 'copy-paste-tools-for-acf'),
				'copiedFull' => __('Block copied (full copy).', 'copy-paste-tools-for-acf'),
				'copiedPartial' => __('Block copied (without media).', 'copy-paste-tools-for-acf'),
				'bufferEmpty' => __('Buffer is empty or has invalid format.', 'copy-paste-tools-for-acf'),
				'cannotPaste' => __('Cannot paste:', 'copy-paste-tools-for-acf'),
				'pasteConfirm' => __('Paste copied values to existing fields (without replacement)?', 'copy-paste-tools-for-acf'),
				'pasteCompleted' => __('Paste completed!', 'copy-paste-tools-for-acf'),
				'confirmDelete' => __('Are you sure?', 'copy-paste-tools-for-acf'),
				'delete' => __('Delete', 'copy-paste-tools-for-acf'),
				'cancel' => __('Cancel', 'copy-paste-tools-for-acf'),
			]
		]);

		wp_enqueue_script('copy-paste-tools-for-acf-admin');

		// Enqueue CSS styles
		wp_enqueue_style(
			'copy-paste-tools-for-acf-admin',
			plugins_url('assets/admin.css', __FILE__),
			[], // No dependencies
			self::VERSION
		);
	}
}

// Initialize the plugin
new Copy_Paste_Tools_For_ACF();



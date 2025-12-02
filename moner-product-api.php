<?php
/**
 * Plugin Name: Moner Product API
 * Description: Custom REST API endpoint to fetch all products with external links
 * Version: 1.0
 * Author: Moner
 */

// Register custom REST API endpoint
add_action('rest_api_init', function () {
    register_rest_route('moner/v1', '/products', array(
        'methods' => 'GET',
        'callback' => 'moner_get_all_products',
        'permission_callback' => 'moner_verify_request',
    ));
});

/**
 * Verify request has valid API key
 */
function moner_verify_request($request) {
    $api_key = $request->get_header('X-API-Key');
    $valid_key = 'moner_secret_key_2024'; // Change this to a secure key
    
    // For development, you can also accept via query parameter
    if (!$api_key) {
        $api_key = $request->get_param('api_key');
    }
    
    return $api_key === $valid_key;
}

/**
 * Get all products with external links
 */
function moner_get_all_products($request) {
    global $wpdb;
    
    // Get parameters
    $page = max(1, intval($request->get_param('page') ?: 1));
    $per_page = min(500, max(1, intval($request->get_param('per_page') ?: 500))); // Max 500 products per page
    $offset = ($page - 1) * $per_page;
    
    // Query to get all products (published, draft, private, pending)
    $product_query = "
        SELECT ID, post_title, post_status, post_type
        FROM {$wpdb->posts}
        WHERE post_type = 'product'
        AND post_status IN ('publish', 'draft', 'private', 'pending', 'future')
        ORDER BY ID DESC
        LIMIT %d OFFSET %d
    ";
    
    $products = $wpdb->get_results($wpdb->prepare($product_query, $per_page, $offset));
    
    // Get total count
    $total_query = "
        SELECT COUNT(ID)
        FROM {$wpdb->posts}
        WHERE post_type = 'product'
        AND post_status IN ('publish', 'draft', 'private', 'pending', 'future')
    ";
    $total = intval($wpdb->get_var($total_query));
    
    $result = array();
    
    foreach ($products as $product) {
        // Get meta data
        $external_link = get_post_meta($product->ID, '_external_product_link', true);
        $daily_profit = get_post_meta($product->ID, '_mpc_daily_profit_usd', true);
        
        $result[] = array(
            'id' => intval($product->ID),
            'name' => $product->post_title,
            'status' => $product->post_status,
            'type' => $product->post_type,
            'external_link' => $external_link ?: '',
            'daily_profit_usd' => $daily_profit ?: '',
        );
    }
    
    // Calculate total pages
    $total_pages = ceil($total / $per_page);
    
    return new WP_REST_Response(array(
        'success' => true,
        'data' => $result,
        'pagination' => array(
            'page' => $page,
            'per_page' => $per_page,
            'total' => $total,
            'total_pages' => $total_pages,
        ),
    ), 200);
}

/**
 * Update product meta via API
 */
add_action('rest_api_init', function () {
    register_rest_route('moner/v1', '/products/(?P<id>\d+)/meta', array(
        'methods' => 'POST',
        'callback' => 'moner_update_product_meta',
        'permission_callback' => 'moner_verify_request',
        'args' => array(
            'id' => array(
                'required' => true,
                'validate_callback' => function($param) {
                    return is_numeric($param);
                }
            ),
        ),
    ));
});

/**
 * Update product meta callback
 */
function moner_update_product_meta($request) {
    $product_id = intval($request->get_param('id'));
    $meta_key = $request->get_param('meta_key');
    $meta_value = $request->get_param('meta_value');
    
    if (!$meta_key || $meta_value === null) {
        return new WP_REST_Response(array(
            'success' => false,
            'message' => 'meta_key and meta_value are required',
        ), 400);
    }
    
    // Verify product exists
    $product = get_post($product_id);
    if (!$product || $product->post_type !== 'product') {
        return new WP_REST_Response(array(
            'success' => false,
            'message' => 'Product not found',
        ), 404);
    }
    
    // Update meta
    $result = update_post_meta($product_id, $meta_key, $meta_value);
    
    return new WP_REST_Response(array(
        'success' => true,
        'product_id' => $product_id,
        'meta_key' => $meta_key,
        'meta_value' => $meta_value,
        'updated' => $result !== false,
    ), 200);
}

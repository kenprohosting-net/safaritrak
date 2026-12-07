    </div>
    <footer class="<?= $isExploreDashboard ? 'explore-footer' : '' ?>"><span>© <?= date('Y') ?> SafariTrak</span><span>Your journey. Safer together.</span></footer>
  </main>
</div>
<?php if (!$isPersistentAppFrame): ?>
<div class="notif-wrap app-global-notifications">
  <button type="button" class="notif-bell" id="notifBell" aria-label="Notifications"><i class="fa-regular fa-bell" aria-hidden="true"></i><span class="notif-dot" id="notifDot"></span></button>
  <div class="notif-dropdown" id="notifDropdown">
    <div class="notif-dropdown-head"><b>Notifications</b><a href="notifications.php">View all</a></div>
    <div class="notif-list" id="notifDropdownList"><p class="notif-empty">Loading...</p></div>
  </div>
</div>
<?php endif; ?>
<?php if ($loadMapLibre && !$isPersistentAppFrame): ?>
  <script src="https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl.js"></script>
<?php elseif ($loadLeaflet && !$isPersistentAppFrame): ?>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<?php endif; ?>
<?php if ($isPersistentAppFrame): ?>
  <script src="dashboard.js?v=<?= hash_file('sha256', __DIR__ . '/../../dashboard.js') ?>"></script>
  <?php if ($isExploreDashboard): ?>
  <script src="persistent-app-frame.js?v=<?= hash_file('sha256', __DIR__ . '/../../persistent-app-frame.js') ?>"></script>
  <?php endif; ?>
<?php else: ?>
  <script src="dashboard.js?v=<?= hash_file('sha256', __DIR__ . '/../../dashboard.js') ?>"></script>
  <script src="map-view-state.js?v=<?= hash_file('sha256', __DIR__ . '/../../map-view-state.js') ?>"></script>
<?php endif; ?>
<script src="location-autocomplete.js?v=<?= hash_file('sha256', __DIR__ . '/../../location-autocomplete.js') ?>"></script>
<?php if (!empty($loadNotifications) && !$isPersistentAppFrame): ?>
  <script src="notifications-widget.js?v=<?= hash_file('sha256', __DIR__ . '/../../notifications-widget.js') ?>"></script>
<?php endif; ?>
<?php if (!empty($loadDashboardMap) && !$isPersistentAppFrame): ?>
  <script src="dashboard-map.js?v=<?= hash_file('sha256', __DIR__ . '/../../dashboard-map.js') ?>"></script>
<?php endif; ?>
<?php if (!empty($loadDashboardPlanner)): ?>
  <script src="dashboard-planner.js?v=<?= hash_file('sha256', __DIR__ . '/../../dashboard-planner.js') ?>"></script>
<?php endif; ?>
<?php if (!empty($isPersistentAppShell)): ?>
  <script src="persistent-app-shell.js?v=<?= hash_file('sha256', __DIR__ . '/../../persistent-app-shell.js') ?>"></script>
<?php endif; ?>
</body>
</html>

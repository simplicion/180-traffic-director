import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('  180WORKSPACE TRAFFIC DIRECTOR: AUTOMATED TEST RUNNER          ');
console.log('================================================================\n');

const repoRoot = path.resolve(__dirname, '../../../../');
const localTsxCandidates = process.platform === 'win32'
  ? [
      path.join(repoRoot, 'apps/backend/node_modules/.bin/tsx.CMD'),
      path.join(repoRoot, 'node_modules/.bin/tsx.CMD'),
    ]
  : [
      path.join(repoRoot, 'apps/backend/node_modules/.bin/tsx'),
      path.join(repoRoot, 'node_modules/.bin/tsx'),
    ];
const resolvedTsxBin = localTsxCandidates.find((p) => fs.existsSync(p));
const tsxCmd = resolvedTsxBin ? `"${resolvedTsxBin}"` : 'npx tsx';

const testFiles = [
  'test_1_signal_extraction.ts',
  'test_2_datacenter_asn_firewall.ts',
  'test_3_hardware_telemetry_probes.ts',
  'test_4_temporal_warmup_window.ts',
  'test_5_stealth_rampup_scaling.ts',
  'test_6_rule_condition_operators.ts',
  'test_7_rule_priority_matrix.ts',
  'test_8_client_shield_and_tag_generator.ts',
  'test_9_analytics_and_anomaly_sentinel.ts',
  'test_10_end_to_end_routing_simulator.ts',
  'test_11_self_hosted_tag_generation_and_edge_eval.ts',
  'test_12_stealth_ramp_up_and_cliff_prevention.ts',
  'test_13_deep_production_audit_5_pillars.ts',
  'test_14_custom_domain_centralized_manager.ts',
  'test_15_centralized_custom_domain_e2e_simulation.ts',
  'test_16_pincode_and_advanced_targeting_matrix.ts',
  'test_17_subpath_media_audio_and_link_cloaking.ts',
  'test_18_cloaking_superiority_matrix.ts',
  'test_19_threat_intelligence_and_tor_sync.ts',
  'test_20_simulator_advanced_signals.ts',
  'test_21_subscription_trial_and_locking.ts',
  'test_24_pixel_configuration_and_encryption.ts',
  'test_25_stealth_pixel_tag_generation.ts',
  'test_26_bot_gated_pixel_filtering.ts',
  'test_27_capi_event_deduplication.ts',
  'test_28_browser_client_event_simulation.ts',
  'test_29_dedicated_domain_e2e_pipeline.ts',
  'test_32_all_filters_comprehensive_matrix.ts',
  'test_33_universal_conversion_events_suite.ts',
  'test_34_in_place_script_proxy_simulation.ts',
  'test_35_meta_ad_rejection_audit_simulation.ts',
  'test_53_ip_ipv6_cidr_hardening.ts',
  'test_54_trusted_proxy_and_ip_spoofing.ts',
  'test_55_ssrf_dns_rebinding_and_redirect_security.ts',
  'test_56_network_intelligence_and_datasets.ts',
  'test_57_decision_engine_determinism_and_explainability.ts',
  'test_58_tenant_isolation_and_domains_security.ts',
  'test_59_cache_bounds_and_redis_resilience.ts',
  'test_60_observability_and_perf_benchmark.ts',
  'test_61_velocity_apikeys_wp_monitor_rbac.ts',
  'test_62_expansion_catalogs_firewall_splits_filters.ts',
  'test_63_creative_metadata_sanitizer.ts'
];

let totalPassed = 0;
let totalFailed = 0;
const results: { file: string; status: 'PASSED' | 'FAILED'; output?: string; error?: string }[] = [];

for (let i = 0; i < testFiles.length; i++) {
  const file = testFiles[i];
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) continue;
  console.log(`[Running Suite ${i + 1}/${testFiles.length}] ${file}...`);
  try {
    const output = execSync(`${tsxCmd} "${filePath}"`, {
      encoding: 'utf-8',
      cwd: repoRoot
    });
    console.log(output);
    results.push({ file, status: 'PASSED', output });
    totalPassed++;
  } catch (err: any) {
    console.error(`❌ FAILED: ${file}`);
    console.error(err.stdout || err.message);
    results.push({ file, status: 'FAILED', error: err.stdout || err.message });
    totalFailed++;
  }
}

console.log('================================================================');
console.log('                      TEST EXECUTION SUMMARY                    ');
console.log('================================================================');
console.log(`Total Suites Run : ${testFiles.length}`);
console.log(`Suites Passed    : ${totalPassed} ✅`);
console.log(`Suites Failed    : ${totalFailed} ❌`);
console.log('================================================================\n');

if (totalFailed > 0) {
  process.exit(1);
}

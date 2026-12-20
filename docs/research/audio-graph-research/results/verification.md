# Verification results (scale 40)

## Correct implementation

| family | cases | failures | first failure |
|---|---|---|---|
| A_analytic | 42 | 0 |  |
| B_static_vs_ref | 120 | 0 |  |
| C_edits_vs_ref | 120 | 0 |  |
| C_burst_vs_ref | 63 | 0 |  |
| D_metamorphic | 105 | 0 |  |
| E_invalid_rejected | 210 | 0 |  |
| F_impulse_alignment | 120 | 0 |  |
| T_directed_vs_ref | 24 | 0 |  |
| G_exec_vs_exec_blocksizes | 21 | 0 |  |
| H_parallel_vs_serial | 63 | 0 |  |
| P_parallel_vs_ref | 63 | 0 |  |
| R_rt_safety | 22 | 0 |  |
| L_latency_impls | 1118 | 0 |  |
| X_concurrent_asap_edits | 21 | 0 |  |
| X_concurrent_asap_edits_parallel | 11 | 0 |  |

## Mutation matrix (scale 20); cell = failing cases / cases

| variant | A_analytic | B_static_vs_ref | C_edits_vs_ref | C_burst_vs_ref | D_metamorphic | E_invalid_rejected | F_impulse_alignment | T_directed_vs_ref | G_exec_vs_exec_blocksizes | H_parallel_vs_serial | P_parallel_vs_ref | R_rt_safety | detected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M01_reset_state_on_swap | 21/42 | 0/60 | 60/60 | 33/33 | 31/55 | 0/110 | 0/60 | 21/24 | 0/11 | 0/33 | 33/33 | 0/12 | yes |
| M02_reset_history_on_swap | 3/42 | 0/60 | 48/60 | 33/33 | 13/55 | 0/110 | 0/60 | 9/24 | 0/11 | 0/33 | 27/33 | 0/12 | yes |
| M03_edit_at_block_start | 11/42 | 0/60 | 40/60 | 22/33 | 0/55 | 0/110 | 0/60 | 14/24 | 11/11 | 0/33 | 33/33 | 0/12 | yes |
| M04_edit_one_sample_late | 33/42 | 57/60 | 60/60 | 33/33 | 0/55 | 0/110 | 0/60 | 24/24 | 0/11 | 0/33 | 33/33 | 0/12 | yes |
| M05_reverse_summation_order | 0/42 | 33/60 | 51/60 | 33/33 | 0/55 | 0/110 | 0/60 | 0/24 | 0/11 | 0/33 | 33/33 | 0/12 | yes |
| M06_incremental_ramp | 0/42 | 0/60 | 57/60 | 33/33 | 0/55 | 0/110 | 0/60 | 3/24 | 0/11 | 0/33 | 33/33 | 0/12 | yes |
| M07_skip_sidechain_pdc | 3/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 3/60 | 3/24 | 0/11 | 0/33 | 0/33 | 0/12 | yes |
| M08_pdc_local_latency_only | 3/42 | 15/60 | 42/60 | 33/33 | 0/55 | 0/110 | 48/60 | 0/24 | 0/11 | 0/33 | 30/33 | 0/12 | yes |
| M09_migrate_by_position | 3/42 | 0/60 | 57/60 | 33/33 | 12/55 | 0/110 | 0/60 | 0/24 | 0/11 | 0/33 | 30/33 | 0/12 | yes |
| M10_free_buffer_early | 0/42 | 48/60 | 48/60 | 33/33 | 16/55 | 0/110 | 36/60 | 0/24 | 0/11 | 27/33 | 0/33 | 0/12 | yes |
| M11_ignore_feedback_chunking | 3/42 | 11/60 | 11/60 | 3/33 | 18/55 | 0/110 | 0/60 | 2/24 | 5/11 | 0/33 | 9/33 | 0/12 | yes |
| M12_dead_node_elim_stateful | 0/42 | 0/60 | 3/60 | 9/33 | 0/55 | 0/110 | 0/60 | 6/24 | 0/11 | 0/33 | 0/33 | 0/12 | yes |
| M13_crossfade_as_jump | 3/42 | 0/60 | 33/60 | 21/33 | 0/55 | 0/110 | 0/60 | 6/24 | 0/11 | 0/33 | 27/33 | 0/12 | yes |
| M14_events_before_txn | 0/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 0/60 | 3/24 | 0/11 | 0/33 | 0/33 | 0/12 | yes |
| M15_bypass_advances_state | 3/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 0/60 | 3/24 | 0/11 | 0/33 | 0/33 | 0/12 | yes |
| M16_skip_cycle_check | 0/42 | 0/60 | 27/60 | 30/33 | 0/55 | 11/110 | 0/60 | 0/24 | 4/11 | 12/33 | 18/33 | 0/12 | yes |
| M17_pairwise_summation | 0/42 | 27/60 | 51/60 | 33/33 | 0/55 | 0/110 | 0/60 | 0/24 | 0/11 | 0/33 | 33/33 | 0/12 | yes |
| M18_parallel_arrival_order_sum | 0/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 0/60 | 0/24 | 0/11 | 20/33 | 22/33 | 0/12 | yes |
| M19_parallel_dependency_off_by_one | 0/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 0/60 | 0/24 | 0/11 | 20/33 | 22/33 | 0/12 | yes |
| M20_drop_retired_plan_in_callback | 0/42 | 0/60 | 0/60 | 0/33 | 0/55 | 0/110 | 0/60 | 0/24 | 0/11 | 0/33 | 0/33 | 12/12 | yes |
| O1_dead_node_elim_stateless | 0/42 | 0/60 | 0/60 | 3/33 | 0/55 | 0/110 | 0/60 | 3/24 | 0/11 | 0/33 | 0/33 | 0/12 | yes |

Total time 112.4s

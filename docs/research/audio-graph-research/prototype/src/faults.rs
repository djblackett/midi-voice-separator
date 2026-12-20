//! Deliberately defective variants ("mutants") used to measure whether the
//! verification harness detects meaningful failures. All are off by default.

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Faults(pub u64);

macro_rules! faults {
    ($( $name:ident = $bit:expr, $label:expr, $desc:expr; )*) => {
        impl Faults {
            $( pub const $name: Faults = Faults(1 << $bit); )*
            pub const TABLE: &'static [(&'static str, Faults, &'static str)] = &[
                $( ($label, Faults(1 << $bit), $desc), )*
            ];
        }
    };
}

faults! {
    RESET_STATE_ON_SWAP = 0, "M01_reset_state_on_swap", "every plan swap rebuilds processors from scratch (state lost)";
    RESET_RINGS_ON_SWAP = 1, "M02_reset_history_on_swap", "output-history rings (used by latency compensation) cleared on every swap";
    EDIT_AT_BLOCK_START = 2, "M03_edit_at_block_start", "a plan is adopted at the start of the block containing its activation time";
    EDIT_ONE_LATE = 3, "M04_edit_one_sample_late", "a plan is adopted one sample after its activation time";
    REVERSE_SUM = 4, "M05_reverse_summation_order", "inputs are summed in descending edge-id order";
    INCREMENTAL_RAMP = 5, "M06_incremental_ramp", "parameter ramps use v += step accumulation";
    SKIP_SIDECHAIN_PDC = 6, "M07_skip_sidechain_pdc", "latency compensation ignores sidechain inputs";
    PDC_LOCAL_ONLY = 7, "M08_pdc_local_latency_only", "arrival latency uses only the immediate source latency (nested paths ignored)";
    MIGRATE_BY_POSITION = 8, "M09_migrate_by_position", "state migration assumes a node keeps its slot index across plans";
    FREE_BUFFER_EARLY = 9, "M10_free_buffer_early", "buffer liveness ends one consumer too early";
    IGNORE_FB_CHUNKING = 10, "M11_ignore_feedback_chunking", "blocks are not split to the minimum feedback delay";
    DNE_STATEFUL = 11, "M12_dead_node_elim_stateful", "dead-node elimination also skips stateful nodes";
    CROSSFADE_AS_JUMP = 12, "M13_crossfade_as_jump", "compensation changes jump even when a crossfade is configured";
    EVENTS_BEFORE_TXN = 13, "M14_events_before_txn", "parameter events at time t are applied before transactions at t";
    BYPASS_RUNS_STATE = 14, "M15_bypass_advances_state", "bypassed stateful processors keep updating their state";
    SKIP_CYCLE_CHECK = 15, "M16_skip_cycle_check", "validation accepts delay-free cycles";
    TREE_SUM = 16, "M17_pairwise_summation", "inputs summed pairwise (tree) instead of sequentially";
    PAR_ARRIVAL_ORDER = 17, "M18_parallel_arrival_order_sum", "parallel executor sums inputs in completion order";
    PAR_DEP_OFF_BY_ONE = 18, "M19_parallel_dependency_off_by_one", "parallel task may start with one unfinished predecessor";
    DROP_PLAN_IN_RT = 19, "M20_drop_retired_plan_in_callback", "retired plans are destroyed inside the audio callback";
}

impl Faults {
    pub fn none() -> Self {
        Faults(0)
    }
    #[inline]
    pub fn has(self, f: Faults) -> bool {
        self.0 & f.0 != 0
    }
    pub fn by_label(s: &str) -> Option<Faults> {
        Self::TABLE.iter().find(|(l, _, _)| *l == s).map(|x| x.1)
    }
}

---- MODULE ConcurrencyLimiter ----
EXTENDS Naturals

CONSTANTS MaxConcurrency, TotalTasks

VARIABLES active, waiting, pending, completed

vars == <<active, waiting, pending, completed>>

Init ==
  /\ active = 0
  /\ waiting = 0
  /\ pending = TotalTasks
  /\ completed = 0

AcquireImmediate ==
  /\ pending > 0
  /\ active < MaxConcurrency
  /\ active' = active + 1
  /\ pending' = pending - 1
  /\ UNCHANGED <<waiting, completed>>

AcquireWait ==
  /\ pending > 0
  /\ active = MaxConcurrency
  /\ waiting' = waiting + 1
  /\ pending' = pending - 1
  /\ UNCHANGED <<active, completed>>

Release ==
  /\ active > 0
  /\ completed' = completed + 1
  /\ IF waiting > 0
     THEN /\ waiting' = waiting - 1
          /\ active' = active
     ELSE /\ waiting' = 0
          /\ active' = active - 1
  /\ UNCHANGED pending

Done ==
  /\ pending = 0
  /\ active = 0
  /\ waiting = 0
  /\ completed = TotalTasks
  /\ UNCHANGED vars

Next ==
  \/ AcquireImmediate
  \/ AcquireWait
  \/ Release
  \/ Done

Spec == Init /\ [][Next]_vars

BoundInvariant ==
  /\ active >= 0
  /\ active <= MaxConcurrency
  /\ (active < MaxConcurrency => waiting = 0)
  /\ active + waiting + pending + completed = TotalTasks

====

export const SAMPLE_CHAPTERS = [
  {
    id: 'ohms-law',
    title: "Ohm's Law & DC Circuits",
    subtitle: 'Physics / Electrical Engineering',
    text: `Chapter 3: Electric Current and Ohm's Law

Electric current is the rate of flow of electric charge through a conductor. In metallic conductors, electric current consists of the drift of free electrons driven by an electric field. An ammeter measures electric current in amperes, while a voltmeter measures potential difference in volts.

Ohm's Law states that the electric current flowing through a metallic conductor is directly proportional to the potential difference across its ends, provided that temperature and other physical conditions remain constant. Mathematically, potential difference equals the product of electric current and electrical resistance.

Electrical resistance is the opposition offered by a conductor to the flow of electric current. A resistor is an electrical component designed to provide a specific electrical resistance in a circuit. Increasing electrical resistance reduces electric current when potential difference remains constant. The electrical resistance of a uniform wire depends on its length, cross-sectional area, and resistivity.

In a series circuit, resistors share the same electric current, and total resistance equals the sum of individual resistances. In a parallel circuit, each branch experiences the same potential difference, and adding parallel branches decreases total resistance.

Power dissipation occurs whenever electric current passes through a resistor, converting electrical energy into thermal energy. Excessive thermal energy causes overheating, which increases the electrical resistance of most metallic conductors and can damage circuit components.

Fig. 3.1: Basic series circuit diagram showing ammeter and resistor.

Exercises:
1. Define Ohm's Law and state its limitations.
2. Calculate the current through a 10-ohm resistor connected to a 5-volt battery.`,
  },
  {
    id: 'cpu-scheduling',
    title: 'CPU Scheduling',
    subtitle: 'Operating Systems',
    text: `Chapter 5: CPU Scheduling

CPU scheduling is the fundamental operating system mechanism that selects which ready process receives the CPU when the processor becomes idle. The short-term scheduler chooses a process from the ready queue and passes control to the dispatcher. The dispatcher performs context switching, switches to user mode, and jumps to the proper instruction location in the selected program.

A running process alternates between a CPU burst and an I/O burst during execution. When a process requests an I/O operation, it enters the waiting queue until the I/O device completes the transfer. Preemptive scheduling allows the scheduler to interrupt a running process and move it back to the ready queue, whereas non-preemptive scheduling lets a process keep the CPU until it terminates or enters a waiting state.

First-Come First-Served (FCFS) scheduling allocates the CPU to processes in the order they arrive in the ready queue. Although FCFS scheduling is simple to implement, it suffers from the convoy effect, where short processes wait behind a long CPU-bound process and average waiting time increases significantly.

Shortest-Job-First (SJF) scheduling assigns the CPU to the process with the smallest next CPU burst. SJF scheduling achieves the minimum average waiting time for a given set of processes, though it requires predicting CPU burst length and can cause starvation for long processes.

Round-Robin (RR) scheduling assigns each process a fixed time quantum in a circular ready queue. When the time quantum expires, a timer interrupt triggers preemption so the process returns to the tail of the ready queue. A very small time quantum increases context switching overhead, while a very large time quantum makes Round-Robin scheduling behave like FCFS scheduling.

Priority scheduling associates a priority number with each process and allocates the CPU to the highest-priority process. Aging prevents starvation by gradually increasing the priority of processes that wait in the ready queue for a long time.

Review Questions:
1. Explain the convoy effect in FCFS scheduling.
2. How does aging solve starvation in priority scheduling?`,
  },
];

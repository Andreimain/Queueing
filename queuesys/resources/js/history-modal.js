document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("infoModal");
    const closeBtn = document.getElementById("closeModal");
    const mName = document.getElementById("mName");
    const mContact = document.getElementById("mContact");
    const timelineEl = document.getElementById("timeline");

    const isStaff = window.isStaff === true;
    const isHead = window.isHead === true;
    const isDepartmentUser = isStaff || isHead;

    const staffOfficeId =
        window.staffOfficeId !== null &&
        window.staffOfficeId !== undefined
            ? Number(window.staffOfficeId)
            : null;

    const escapeHtml = (value) => {
        return String(value ?? "—").replace(/[&<>"']/g, (char) => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;",
            };

            return entities[char];
        });
    };

    document.querySelectorAll(".infoBtn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const tickets = JSON.parse(btn.dataset.tickets || "[]");
            const transfers = JSON.parse(btn.dataset.transfers || "[]");

            const registrationOfficeIdRaw =
                btn.dataset.registrationOfficeId;

            const registrationOfficeId =
                registrationOfficeIdRaw !== undefined &&
                registrationOfficeIdRaw !== null &&
                registrationOfficeIdRaw !== ""
                    ? Number(registrationOfficeIdRaw)
                    : null;

            const registrationOffice =
                btn.dataset.registrationOffice || "—";

            const isOtherRegistration =
                registrationOfficeId === null;

            mName.textContent = btn.dataset.name || "—";
            mContact.textContent = btn.dataset.contact || "—";

            timelineEl.innerHTML = "";

            const events = [];

            const sortedTransfers = [...transfers].sort(
                (a, b) =>
                    new Date(a.transferred_at) -
                    new Date(b.transferred_at)
            );

            const sortedTickets = [...tickets].sort(
                (a, b) =>
                    new Date(a.created_at) -
                    new Date(b.created_at)
            );

            if (isOtherRegistration) {
                events.push({
                    type: "other_registered",
                    date:
                        btn.dataset.createdAt ||
                        new Date().toISOString(),
                    office: registrationOffice,
                });
            } else {
                if (
                    !isDepartmentUser ||
                    registrationOfficeId === staffOfficeId
                ) {
                    const firstTransfer = sortedTransfers[0];
                    const firstTicket = sortedTickets[0];

                    const registrationTicket =
                        firstTransfer?.from_ticket_number ??
                        firstTicket?.ticket_number ??
                        null;

                    const registrationDate =
                        firstTicket?.created_at ||
                        btn.dataset.createdAt ||
                        new Date().toISOString();

                    if (registrationTicket) {
                        events.push({
                            type: "registered",
                            date: registrationDate,
                            ticket: registrationTicket,
                            office: registrationOffice,
                            officeId: registrationOfficeId,
                        });
                    }
                }

                sortedTransfers.forEach((transfer) => {
                    const fromOfficeId =
                        Number(transfer.from_office_id);

                    const toOfficeId =
                        Number(transfer.to_office_id);

                    const belongsToDepartment =
                        fromOfficeId === staffOfficeId ||
                        toOfficeId === staffOfficeId;

                    if (
                        isDepartmentUser &&
                        !belongsToDepartment
                    ) {
                        return;
                    }

                    events.push({
                        type: "transferred",
                        date: transfer.transferred_at,
                        fromOffice:
                            transfer.from_office?.name ?? "—",
                        toOffice:
                            transfer.to_office?.name ?? "—",
                        fromTicket:
                            transfer.from_ticket_number ?? null,
                        toTicket:
                            transfer.to_ticket_number ?? null,
                        transferredBy:
                            transfer.transferred_by?.name ??
                            "Unknown",
                        fromOfficeId,
                        toOfficeId,
                    });
                });

                if (sortedTickets.length) {
                    const final =
                        sortedTickets[sortedTickets.length - 1];

                    const finalOfficeId =
                        final.office_id !== null &&
                        final.office_id !== undefined
                            ? Number(final.office_id)
                            : null;

                    if (
                        !isDepartmentUser ||
                        finalOfficeId === staffOfficeId
                    ) {
                        events.push({
                            type: final.status,
                            date: final.updated_at,
                            ticket: final.ticket_number,
                            queue: final.queue_number,
                            office:
                                final.office?.name ??
                                registrationOffice,
                            cashier:
                                final.cashier?.name ?? null,
                            officeId: finalOfficeId,
                        });
                    }
                }
            }

            events.sort(
                (a, b) =>
                    new Date(a.date) -
                    new Date(b.date)
            );

            events.forEach((event, index) => {
                const isLast = index === events.length - 1;

                const date = new Date(event.date).toLocaleString(
                    "en-PH",
                    {
                        dateStyle: "medium",
                        timeStyle: "short",
                    }
                );

                let dotColor = "#9ca3af";
                let title = "";
                let content = "";

                if (event.type === "other_registered") {
                    dotColor = "#9ca3af";
                    title = "Registration Recorded";

                    content = `
                        <div class="text-sm text-gray-700">
                            Office visited:
                            <strong>${escapeHtml(event.office)}</strong>
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            This registration did not join a queue.
                        </div>
                    `;
                }

                if (event.type === "registered") {
                    dotColor = "#9ca3af";
                    title = "Registered";

                    content = `
                        <div class="text-sm text-gray-700">
                            <strong>${escapeHtml(event.ticket)}</strong>
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            ${escapeHtml(event.office)}
                        </div>
                    `;
                }

                if (event.type === "transferred") {
                    dotColor = "#3b82f6";
                    title = "Transferred";

                    const ticketChange =
                        event.fromTicket && event.toTicket
                            ? `
                                <div class="mt-2 inline-flex flex-wrap items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800">
                                    <span>${escapeHtml(event.fromTicket)}</span>
                                    <span class="text-blue-400">→</span>
                                    <span>${escapeHtml(event.toTicket)}</span>
                                </div>
                            `
                            : "";

                    content = `
                        <div class="text-sm text-gray-700">
                            ${escapeHtml(event.fromOffice)}

                            <span class="mx-2 text-gray-400">→</span>

                            ${escapeHtml(event.toOffice)}
                        </div>

                        ${ticketChange}

                        <div class="text-xs text-gray-500 mt-2">
                            Transferred by:
                            <strong>${escapeHtml(event.transferredBy)}</strong>
                        </div>
                    `;
                }

                if (event.type === "done") {
                    dotColor = "#10b981";
                    title = "Completed";

                    content = `
                        <div class="text-sm text-gray-700">
                            <strong>${escapeHtml(event.ticket)}</strong>
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            ${escapeHtml(event.office)}
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            Completed by:
                            <strong>${escapeHtml(event.cashier)}</strong>
                        </div>
                    `;
                }

                if (event.type === "skipped") {
                    dotColor = "#f59e0b";
                    title = "Skipped";

                    content = `
                        <div class="text-sm text-gray-700">
                            <strong>${escapeHtml(event.ticket)}</strong>
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            ${escapeHtml(event.office)}
                        </div>

                        <div class="text-xs text-gray-500 mt-1">
                            Handled by:
                            <strong>${escapeHtml(event.cashier)}</strong>
                        </div>
                    `;
                }

                timelineEl.innerHTML += `
                    <div class="flex gap-6 relative">
                        <div class="flex flex-col items-center">
                            <div
                                class="w-4 h-4 rounded-full border-2 border-white shadow"
                                style="
                                    background-color: ${dotColor};
                                    width: 16px;
                                    height: 16px;
                                    flex-shrink: 0;
                                "
                            ></div>

                            ${
                                !isLast
                                    ? `
                                        <div class="w-0.5 bg-gray-300 flex-1 mt-3"></div>
                                    `
                                    : ""
                            }
                        </div>

                        <div class="flex-1 pb-6">
                            <div class="bg-white border rounded-xl shadow-sm p-4">
                                <div class="font-semibold text-sm text-gray-800">
                                    ${title}
                                </div>

                                <div class="text-xs text-gray-500 mt-1">
                                    ${escapeHtml(date)}
                                </div>

                                <div class="mt-3">
                                    ${content}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            });

            modal.classList.remove("hidden");
            modal.classList.add("flex");
        });
    });

    closeBtn.addEventListener("click", () => {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
    });

    modal.addEventListener("click", (e) => {
        if (e.target === modal) {
            modal.classList.add("hidden");
            modal.classList.remove("flex");
        }
    });
});

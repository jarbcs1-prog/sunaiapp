import { db } from "@sunai/db";

const rows = await db.contact.findMany({
	where: {
		OR: [{ firstName: { contains: "John" } }, { lastName: { contains: "John" } }],
	},
	select: {
		id: true,
		firstName: true,
		lastName: true,
		phone: true,
		methods: { select: { id: true, kind: true, value: true } },
		company: { select: { name: true } },
		createdAt: true,
	},
	take: 10,
});
console.log(JSON.stringify(rows, null, 1));
process.exit(0);

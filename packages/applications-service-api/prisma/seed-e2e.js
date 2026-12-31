 
const fs = require('fs');
const path = require('path');
const { parse, printParseErrorCode } = require('jsonc-parser');
const { omit } = require('lodash');
const { stageNameFromValue } = require('../src/utils/application.mapper');

const fixtureDirectory = path.join(__dirname, 'e2e-fixtures', 'legacy');
const fixtureReferences = ['BC0110001', 'EN010009', 'EN010085', 'EN010102', 'EN010116', 'TR033002'];
const documentStages = {
	0: '0',
	1: 'pre-application',
	2: 'acceptance',
	3: 'pre-examination',
	4: 'examination',
	5: 'recommendation',
	6: 'decision',
	7: 'post_decision'
};

function readFixtures() {
	return fixtureReferences.map((reference) => {
		const file = path.join(fixtureDirectory, `${reference}.jsonc`);
		const errors = [];
		const fixture = parse(fs.readFileSync(file, 'utf8'), errors);
		if (errors.length) {
			throw new Error(
				`Invalid fixture ${file}: ${errors.map((e) => printParseErrorCode(e.error)).join(', ')}`
			);
		}
		if (fixture?.projectData?.caseReference !== reference) {
			throw new Error(`Incorrect case reference in ${file}`);
		}
		return fixture;
	});
}

function date(value) {
	if (value === null || value === undefined || value === '') return null;
	const match =
		/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?Z?)?$/.exec(
			value
		);
	if (!match) throw new Error(`Invalid date: ${value}`);
	const [, year, month, day, hour = '00', minute = '00', second = '00', milliseconds = '0'] = match;
	const result = new Date(
		`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${hour}:${minute}:${second}.${milliseconds.padEnd(3, '0')}Z`
	);
	if (
		Number.isNaN(result.getTime()) ||
		result.getUTCFullYear() !== Number(year) ||
		result.getUTCMonth() !== Number(month) - 1 ||
		result.getUTCDate() !== Number(day) ||
		result.getUTCHours() !== Number(hour) ||
		result.getUTCMinutes() !== Number(minute) ||
		result.getUTCSeconds() !== Number(second)
	)
		throw new Error(`Invalid date: ${value}`);
	return result;
}

function sometimeNextYear(today) {
	const year = today.getUTCFullYear() + 1;
	const start = Date.UTC(year, 0, 1);
	const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
	return new Date(start + Math.floor(Math.random() * days) * 86400000);
}

function createRandomIdGenerator() {
	const minimumId = 100000000;
	const maximumId = 2147483647;
	const range = maximumId - minimumId + 1;
	const usedIds = new Set();
	return () => {
		if (usedIds.size === range) throw new Error('ID range is exhausted');
		let id = minimumId + Math.floor(Math.random() * range);
		while (usedIds.has(id)) id = id === maximumId ? minimumId : id + 1;
		usedIds.add(id);
		return id;
	};
}

function mapProject(source, now, randomId) {
	const closingDate =
		date(source.dateOfRelevantRepresentationClose) === null ? null : sometimeNextYear(now);
	if (typeof source.stage !== 'number') {
		const project = {
			...source,
			id: undefined,
			createdAt: undefined,
			modifiedAt: undefined,
			dateOfDCOAcceptance: date(source.dateOfDcoAcceptance),
			dateOfDCOSubmission: date(source.dateOfDcoSubmission),
			datePINSFirstNotifiedOfProject: date(source.datePinsFirstNotifiedOfProject),
			dateIAPIDue: date(source.dateIapiDue),
			notificationDateForPMAndEventsDirectlyFollowingPM: date(
				source.notificationDateForPmAndEventsDirectlyFollowingPm
			),
			dateOfDcoAcceptance: undefined,
			dateOfDcoSubmission: undefined,
			datePinsFirstNotifiedOfProject: undefined,
			dateIapiDue: undefined,
			notificationDateForPmAndEventsDirectlyFollowingPm: undefined,
			...mapDateFields(source, projectDateFields),
			dateOfRelevantRepresentationClose: closingDate
		};
		return Object.fromEntries(Object.entries(project).filter(([, value]) => value != null));
	}

	const stage = stageNameFromValue(source.stage);
	if (!stage) throw new Error(`Unknown project stage ${source.stage} for ${source.caseReference}`);
	const reference = source.caseReference;
	return {
		caseId: randomId(),
		caseReference: reference,
		projectName: source.projectName,
		projectDescription: source.summary,
		publishStatus: 'published',
		sector: source.proposal,
		projectType: source.proposal,
		sourceSystem: source.sourceSystem,
		stage,
		projectLocation: source.projectLocation,
		projectEmailAddress: source.projectEmailAddress,
		regions: source.region?.toLowerCase().replace(/ /g, '_') ?? null,
		easting: source.anticipatedGridRefEasting,
		northing: source.anticipatedGridRefNorthing,
		mapZoomLevel: source.mapZoomLevel,
		anticipatedDateOfSubmission: date(source.anticipatedDateOfSubmission),
		anticipatedSubmissionDateNonSpecific: source.anticipatedSubmissionDateNonSpecific,
		dateOfDCOSubmission: date(source.dateOfDcoSubmission),
		dateOfDCOAcceptance: date(
			source.dateOfDcoAcceptanceNonAcceptance || source.dateOfDcoAcceptance
		),
		preliminaryMeetingStartDate: date(source.dateOfPreliminaryMeeting),
		confirmedStartOfExamination: date(source.confirmedStartOfExamination),
		dateTimeExaminationEnds: date(source.dateTimeExaminationEnds),
		dateOfRepresentationPeriodOpen: date(source.dateOfRepresentationPeriodOpen),
		dateOfRelevantRepresentationClose: closingDate,
		dateRRepAppearOnWebsite: date(source.dateRRepAppearOnWebsite),
		stage4ExtensionToExamCloseDate: date(source.stage4ExtensiontoExamCloseDate),
		stage5ExtensionToRecommendationDeadline: date(source.stage5ExtensiontoRecommendationDeadline),
		stage5ExtensionToDecisionDeadline: date(source.stage5ExtensiontoDecisionDeadline),
		dateOfRecommendations: date(source.dateOfRecommendations),
		confirmedDateOfDecision: date(source.confirmedDateOfDecision),
		dateProjectWithdrawn: date(source.dateProjectWithdrawn),
		dateOfNonAcceptance: date(source.dateOfNonAcceptance),
		dateProjectAppearsOnWebsite: date(source.dateProjectAppearsOnWebsite),
		modifiedAt: date(source.modified),
		isMaterialChange: source.caseSubType?.toLowerCase() === 'mc',
		applicantId: String(randomId())
	};
}

const projectDateFields = [
	'dateProjectAppearsOnWebsite',
	'anticipatedDateOfSubmission',
	'dateOfRepresentationPeriodOpen',
	'dateOfRelevantRepresentationClose',
	'dateRRepAppearOnWebsite',
	'confirmedStartOfExamination',
	'dateTimeExaminationEnds',
	'stage4ExtensionToExamCloseDate',
	'stage5ExtensionToRecommendationDeadline',
	'dateOfRecommendations',
	'dateOfNonAcceptance',
	'confirmedDateOfDecision',
	'stage5ExtensionToDecisionDeadline',
	'dateProjectWithdrawn',
	'section46Notification',
	'screeningOpinionSought',
	'screeningOpinionIssued',
	'scopingOpinionSought',
	'scopingOpinionIssued',
	'deadlineForAcceptanceDecision',
	'dateSection58NoticeReceived',
	'preliminaryMeetingStartDate',
	'deadlineForCloseOfExamination',
	'deadlineForSubmissionOfRecommendation',
	'deadlineForDecision',
	'jRPeriodEndDate',
	'extensionToDateRelevantRepresentationsClose',
	'notificationDateForEventsDeveloper',
	'rule6LetterPublishDate',
	'rule8LetterPublishDate',
	'dateOfReOpenRelevantRepresentationClose',
	'dateOfReOpenRelevantRepresentationStart'
];

function mapDateFields(source, fields) {
	return Object.fromEntries(fields.map((field) => [field, date(source[field])]));
}

function omitNullFields(value) {
	return Object.fromEntries(Object.entries(value).filter(([, field]) => field != null));
}

function mapServiceUsers(fixture, applicantId) {
	if (fixture.serviceUserData) {
		return fixture.serviceUserData.map((user) => omit(user, ['id', 'createdAt', 'modifiedAt']));
	}
	const project = fixture.projectData;
	const users = [
		{
			serviceUserId: applicantId,
			caseReference: project.caseReference,
			organisationName: project.promoterName,
			firstName: project.promoterFirstName,
			lastName: project.promoterLastName,
			email: project.applicantEmailAddress,
			phoneNumber: project.applicantPhoneNumber,
			webAddress: project.webAddress
		}
	];
	for (const representation of fixture.representationData) {
		const base = `legacy:${project.caseReference}:representation:${representation.id}`;
		users.push({
			serviceUserId: `${base}:represented`,
			caseReference: project.caseReference,
			firstName: representation.personalName
		});
		if (representation.representative) {
			users.push({
				serviceUserId: `${base}:representative`,
				caseReference: project.caseReference,
				firstName: representation.representative
			});
		}
	}
	return users;
}

function documentId(document) {
	return `legacy:${document.caseReference}:${document.id}`;
}

function mapDocuments(fixture, caseId) {
	const project = fixture.projectData;
	return fixture.documentData.map((document) => {
		if (typeof project.stage !== 'number') {
			return omit(document, ['id', 'createdAt', 'modifiedAt']);
		}
		const isDevelopersApplication =
			document.category?.toLowerCase().replace(/[^a-z0-9]/g, '') === 'developersapplication';
		const stage = isDevelopersApplication
			? 'developers_application'
			: document.stage === null
				? null
				: documentStages[document.stage];
		if (document.stage !== null && !stage) {
			throw new Error(`Unknown document stage ${document.stage} for ${project.caseReference}`);
		}
		return {
			documentId: documentId(document),
			caseId,
			caseRef: document.caseReference,
			documentReference: document.dataId,
			documentType: document.type,
			stage,
			filter1: document.filter1,
			filter2: document.filter2,
			description: document.description,
			size: document.size,
			mime: document.mime,
			publishedDocumentURI: document.path
				? `${process.env.DOCUMENTS_HOST || 'https://nitestaz.planninginspectorate.gov.uk/wp-content/ipc/uploads/projects/'}${document.path}`
				: null,
			publishedStatus: document.status?.toLowerCase() ?? null,
			datePublished: document.datePublished,
			author: document.author,
			representative: document.representative,
			lastModified: document.lastModified,
			dateCreated: document.dateCreated
		};
	});
}

function mapRepresentations(fixture, documentIds, caseId, randomId) {
	const project = fixture.projectData;
	return fixture.representationData.map((representation) => {
		if (typeof project.stage !== 'number') {
			const rest = omit(representation, ['id', 'createdAt', 'modifiedAt', 'useOfAi']);
			return omitNullFields({
				...rest,
				dateReceived: date(rest.dateReceived),
				useOfAI: representation.useOfAi === 'unknown' ? undefined : representation.useOfAi
			});
		}
		const reference = project.caseReference;
		const base = `legacy:${reference}:representation:${representation.id}`;
		const attachments =
			representation.attachments
				?.split(',')
				.flatMap((value) => {
					const key = value.trim();
					return documentIds.get(key) || [key];
				})
				.join(',') ?? null;
		return {
			representationId: randomId(),
			caseId,
			caseReference: reference,
			referenceId: representation.uniqueReference,
			status: 'published',
			dateReceived: date(representation.dateRrepReceived),
			representationComment: representation.representationRedacted,
			representationType: representation.repFrom,
			representedId: `${base}:represented`,
			representativeId: representation.representative ? `${base}:representative` : null,
			attachmentIds: attachments
		};
	});
}

function mapTimetables(fixture, randomId) {
	const legacy = typeof fixture.projectData.stage === 'number';
	return fixture.timetableData.map((event) => {
		if (!legacy) {
			const rest = omit(event, ['createdAt', 'modifiedAt']);
			return {
				...rest,
				eventDeadlineStartDate: date(rest.eventDeadlineStartDate),
				date: date(rest.date)
			};
		}
		if (!event.typeOfEvent && !event.timetableType) {
			throw new Error(`Missing timetable type for ${event.caseReference}: ${event.id}`);
		}
		if (event.title == null || event.description == null) {
			throw new Error(
				`Missing timetable title or description for ${event.caseReference}: ${event.id}`
			);
		}
		return {
			eventId: randomId(),
			caseReference: event.caseReference,
			type: event.typeOfEvent || event.timetableType,
			eventTitle: event.title,
			description: event.description,
			eventDeadlineStartDate: date(event.dateTimeDeadlineStart),
			date: date(event.dateOfEvent),
			createdAt: date(event.dateCreated),
			modifiedAt: date(event.dateLastModified)
		};
	});
}

function prepareFixtures(fixtures, now = new Date()) {
	const randomId = createRandomIdGenerator();
	const documentIds = new Map();
	for (const fixture of fixtures) {
		if (typeof fixture.projectData.stage !== 'number') continue;
		for (const document of fixture.documentData) {
			const existing = documentIds.get(document.dataId) || [];
			existing.push(documentId(document));
			documentIds.set(document.dataId, existing);
		}
	}
	return fixtures.map((fixture) => {
		const project = mapProject(fixture.projectData, now, randomId);
		return {
			project,
			serviceUsers: mapServiceUsers(fixture, project.applicantId),
			documents: mapDocuments(fixture, project.caseId),
			representations: mapRepresentations(fixture, documentIds, project.caseId, randomId),
			timetables: mapTimetables(fixture, randomId),
			timetableItems: (fixture.timetableEventItemData || []).map((item) => omit(item, ['id'])),
			advice: fixture.adviceData.map((item) =>
				omitNullFields({
					...omit(item, ['createdAt', 'modifiedAt']),
					enquiryDate: date(item.enquiryDate),
					adviceDate: date(item.adviceDate)
				})
			),
			updates: (fixture.projectUpdateData || []).map((item) =>
				omit(item, ['id', 'createdAt', 'modifiedAt'])
			)
		};
	});
}

async function cleanup(tx, references) {
	console.log(`Cleaning up existing data for cases: ${references.join(', ')}`);
	const projects = await tx.project.findMany({
		where: { caseReference: { in: references } },
		select: { caseId: true, applicantId: true }
	});
	const caseIds = projects.map(({ caseId }) => caseId);
	const representations = await tx.representation.findMany({
		where: { OR: [{ caseReference: { in: references } }, { caseId: { in: caseIds } }] },
		select: {
			representationId: true,
			caseReference: true,
			representedId: true,
			representativeId: true
		}
	});
	const sharedRepresentation = representations.find(
		({ caseReference }) => !references.includes(caseReference)
	);
	if (sharedRepresentation) {
		throw new Error(
			`Representation ${sharedRepresentation.representationId} belongs to another case`
		);
	}
	const eventIds = (
		await tx.examinationTimetable.findMany({
			where: { caseReference: { in: references } },
			select: { eventId: true }
		})
	).map(({ eventId }) => eventId);
	const representationIds = representations.map(({ representationId }) => representationId);
	const sharedDocument = await tx.document.findFirst({
		where: {
			OR: [{ representationId: { in: representationIds } }, { caseId: { in: caseIds } }],
			caseRef: { notIn: references }
		},
		select: { documentId: true }
	});

	if (sharedDocument)
		throw new Error(`Document ${sharedDocument.documentId} belongs to another case`);
	const sharedAdvice = await tx.advice.findFirst({
		where: { caseId: { in: caseIds }, caseReference: { notIn: references } },
		select: { adviceId: true }
	});

	if (sharedAdvice) throw new Error(`Advice ${sharedAdvice.adviceId} belongs to another case`);
	await tx.document.deleteMany({
		where: {
			OR: [
				{ caseRef: { in: references } },
				{ caseRef: null, representationId: { in: representationIds } },
				{ caseRef: null, caseId: { in: caseIds } }
			]
		}
	});
	await tx.examinationTimetableEventItem.deleteMany({ where: { eventId: { in: eventIds } } });
	await tx.examinationTimetable.deleteMany({ where: { caseReference: { in: references } } });
	await tx.advice.deleteMany({
		where: { OR: [{ caseReference: { in: references } }, { caseId: { in: caseIds } }] }
	});
	await tx.projectUpdate.deleteMany({ where: { caseReference: { in: references } } });
	await tx.representation.deleteMany({ where: { representationId: { in: representationIds } } });
	await tx.project.deleteMany({ where: { caseReference: { in: references } } });
	const userIds = [
		...new Set(
			[
				...projects.map((project) => project.applicantId),
				...representations.flatMap((representation) => [
					representation.representedId,
					representation.representativeId
				])
			].filter(Boolean)
		)
	];
	await tx.serviceUser.deleteMany({
		where: {
			OR: [{ caseReference: { in: references } }, { serviceUserId: { in: userIds } }],
			Applicant: { none: {} },
			Represented: { none: {} },
			Representative: { none: {} }
		}
	});
}

async function createInBatches(model, data) {
	for (let i = 0; i < data.length; i += 50) {
		await model.createMany({ data: data.slice(i, i + 50) });
	}
}

async function seedProjects(tx, fixtures) {
	await createInBatches(
		tx.serviceUser,
		fixtures.flatMap((fixture) => fixture.serviceUsers)
	);
	await createInBatches(
		tx.project,
		fixtures.map((fixture) => fixture.project)
	);
}

async function seedDocuments(tx, fixtures) {
	await createInBatches(
		tx.document,
		fixtures.flatMap((fixture) => fixture.documents)
	);
}

async function seedRepresentations(tx, fixtures) {
	await createInBatches(
		tx.representation,
		fixtures.flatMap((fixture) => fixture.representations)
	);
}

async function seedTimetables(tx, fixtures) {
	await createInBatches(
		tx.examinationTimetable,
		fixtures.flatMap((fixture) => fixture.timetables)
	);
	await createInBatches(
		tx.examinationTimetableEventItem,
		fixtures.flatMap((fixture) => fixture.timetableItems)
	);
}

async function seedAdvice(tx, fixtures) {
	await createInBatches(
		tx.advice,
		fixtures.flatMap((fixture) => fixture.advice)
	);
}

async function seedUpdates(tx, fixtures) {
	await createInBatches(
		tx.projectUpdate,
		fixtures.flatMap((fixture) => fixture.updates)
	);
}

async function seedE2e(prismaClient, fixtures = readFixtures()) {
	const prepared = prepareFixtures(fixtures);
	const references = fixtures.map(({ projectData }) => projectData.caseReference);
	if (new Set(references).size !== references.length)
		throw new Error('Duplicate fixture case references');
	await prismaClient.$transaction(
		async (tx) => {
			await cleanup(tx, references);
			await seedProjects(tx, prepared);
			await seedDocuments(tx, prepared);
			await seedRepresentations(tx, prepared);
			await seedTimetables(tx, prepared);
			await seedAdvice(tx, prepared);
			await seedUpdates(tx, prepared);
		},
		{ timeout: 180000 }
	);
}

if (require.main === module) {
	if (process.env.NODE_ENV === 'production') {
		console.error('E2e fixtures must not be seeded in production');
		process.exitCode = 1;
	} else {
		const { prismaClient } = require('../src/lib/prisma');
		seedE2e(prismaClient)
			.then(() => {
				console.log(`🌱 Seeded e2e cases: ${fixtureReferences.join(', ')}`);
			})
			.catch((error) => {
				console.error(error);
				process.exitCode = 1;
			})
			.finally(() => prismaClient.$disconnect());
	}
}

module.exports = { seedE2e, readFixtures, prepareFixtures, date, sometimeNextYear };

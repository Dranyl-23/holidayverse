<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\LetterStatus;
use App\Models\Letter;
use App\Models\LetterCategory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Curated initial editorial corpus for "Letters You Needed" across all 8 required categories.
 * Every letter is written with warmth, sincerity, inclusivity, and zero clinical/presumptive claims.
 */
final class LettersSeeder extends Seeder
{
    public function run(): void
    {
        $publishedAt = CarbonImmutable::parse('2026-12-01T00:00:00+08:00')->setTimezone('UTC');

        $catalog = [
            [
                'slug' => 'for-the-tired',
                'name' => 'For the Tired',
                'description' => 'Quiet permission to exhale, set the weight down, and rest without guilt.',
                'sort_order' => 1,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT01000000000001',
                        'title' => 'You Do Not Have to Earn Tonight’s Rest',
                        'body' => "If this year asked more of you than anyone noticed, please let tonight be gentle.\n\nYou have carried deadlines, quiet worries, and days that ran far longer than the daylight. Even the unfinished things on your list can wait until morning.\n\nPut your shoulders down. Pour something warm. Rest is not a prize reserved for people who finished everything—it is something you are allowed to receive simply because you are human, and you made it here.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['rest', 'gentleness', 'year-end'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT01000000000002',
                        'title' => 'Slow Progress Still Counts',
                        'body' => "There are seasons meant for running and seasons meant simply for keeping the lantern lit.\n\nIf all you had energy for this week was getting through the ordinary hours, please do not measure yourself against someone else’s highlight reel. Quiet endurance rarely looks loud, yet it is the very thing that carried you into December.\n\nTake a slow breath tonight. Tomorrow does not require a miracle—only your next small, steady step.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['pace', 'endurance', 'calm'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT01000000000003',
                        'title' => 'A Quiet Chair by the Window',
                        'body' => "Not every December evening has to be loud, festive, or crowded to matter.\n\nSometimes the kindest holiday gift you can give yourself is an unhurried hour—phone face down, warm light on the wall, and zero obligation to perform cheerfulness for anyone.\n\nLet the snow fall outside the glass. You have done enough for today.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['quiet', 'solitude', 'warmth'],
                    ],
                ],
            ],
            [
                'slug' => 'for-the-lonely',
                'name' => 'For the Lonely',
                'description' => 'Warm company for quiet nights, distant tables, and seasons that feel far from home.',
                'sort_order' => 2,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT02000000000001',
                        'title' => 'There Is a Lamp Lit for You Here',
                        'body' => "The holidays can make an empty room feel louder than any other time of year. If tonight feels quieter than you hoped, I am glad you wandered into this little village.\n\nBeing alone in a moment does not mean you are forgotten or unlovable. Sometimes life stretches distance between the people we care about and the places we stand right now.\n\nWherever you are reading this, consider a seat saved for you by the warm window—you belong in this winter night just as much as anyone.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['belonging', 'warmth', 'company'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT02000000000002',
                        'title' => 'Across the Miles That Separate Us',
                        'body' => "Distance has a way of turning simple memories—a shared laugh, a familiar kitchen, an ordinary commute—into treasures.\n\nIf the people you miss are far away in miles or in time, let yourself honor how deeply you still care. Missing someone is never a flaw; it is proof that love was real enough to leave a mark.\n\nLook up at the same December sky tonight. Warmth travels farther than we think.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['distance', 'home', 'remembrance'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT02000000000003',
                        'title' => 'Your Story Still Has People Waiting to Meet You',
                        'body' => "It is easy to look at the calendar and believe that every meaningful friendship or warm chapter should already be here.\n\nYet some of the kindest conversations of your life have not even happened yet. People who will laugh at your jokes, remember how you take your coffee, and sit beside you without rushing are still ahead on the road.\n\nKeep your door cracked open to tomorrow. This chapter is not the whole book.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['hope', 'connection', 'future'],
                    ],
                ],
            ],
            [
                'slug' => 'for-the-dreamers',
                'name' => 'For the Dreamers',
                'description' => 'Encouragement for quiet builders, hopeful starters, and visions still taking shape.',
                'sort_order' => 3,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT03000000000001',
                        'title' => 'Keep the Blueprint Alive',
                        'body' => "Every building that now glows with warm windows began as a crooked sketch on a quiet desk.\n\nIf the dream you carried through 2026 took longer than planned—or had to be redrawn twice—do not mistake detours for defeat. You know far more now than when you first imagined it.\n\nProtect that quiet spark. The world always has room for something built with patience and heart.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['craft', 'dreams', 'perseverance'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT03000000000002',
                        'title' => 'Small Starts Grow Tall Roots',
                        'body' => "You do not need the entire staircase mapped out before you step onto the first stair.\n\nGreat work rarely arrives in a single dramatic burst; it grows from small honest hours when nobody is applauding yet. Every draft, every practice run, and every curious question you asked this year was quietly laying stone beneath your feet.\n\nKeep building in the direction that makes you feel alive.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['beginnings', 'patience', 'growth'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT03000000000003',
                        'title' => 'Give Your Curiosity Room to Breathe',
                        'body' => "Somewhere along the way, adults are told that wonder is impractical. Please do not believe it.\n\nYour curiosity—the ideas you scribble late at night, the worlds you imagine, the kinder ways you think things could work—is not childish. It is how anything worthwhile enters the world.\n\nCarry that wonder straight into 2027.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['wonder', 'creativity', '2027'],
                    ],
                ],
            ],
            [
                'slug' => 'for-the-overthinkers',
                'name' => 'For the Overthinkers',
                'description' => 'A calm exhale for racing thoughts, replayed conversations, and heavy what-ifs.',
                'sort_order' => 4,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT04000000000001',
                        'title' => 'You Can Set Down Tomorrow’s Questions Tonight',
                        'body' => "Your mind works overtime because you care deeply about getting things right and not letting anyone down.\n\nStill, tonight does not need every hypothetical solved before midnight. Most of the storms we rehearse at 11 PM never arrive in the shape we feared—and the ones that do are met best with a rested heart, not an exhausted one.\n\nNotice one solid thing right in front of you: the warmth of the room, the quiet breath in your chest. Right now, you are safe to pause.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['calm', 'clarity', 'present'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT04000000000002',
                        'title' => 'Nobody Is Grading That Conversation as Harshly as You Are',
                        'body' => "If you are still replaying a sentence you wish you had phrased differently last week or last spring, let this be your gentle nudge to release the replay button.\n\nPeople remember your overall kindness far more than an imperfect moment. You are allowed to be human, to learn in real time, and to forgive the version of yourself who was simply doing their best with what they knew that day.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['self-kindness', 'grace', 'release'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT04000000000003',
                        'title' => 'One Step Is Plenty of Clarity',
                        'body' => "Certainty rarely arrives before motion. Usually we only get enough lantern light to see the next few cobblestones ahead—and that is still enough to cross the whole village.\n\nYou do not have to predict every outcome of 2027 tonight. Choose one honest next step when morning comes, and trust that you will meet the rest when it arrives.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['trust', 'clarity', 'peace'],
                    ],
                ],
            ],
            [
                'slug' => 'for-the-strong-ones',
                'name' => 'For the Strong Ones',
                'description' => 'For the dependable helpers who hold everyone else up and rarely ask for a hand.',
                'sort_order' => 5,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT05000000000001',
                        'title' => 'Even the Lighthouse Needs Care',
                        'body' => "Everyone leans on you because you are steady, calm in a pinch, and quick to show up when someone calls.\n\nBut being dependable does not mean you are made of stone. You are allowed to admit when a week feels heavy, to let someone else pick up the errands, and to receive warmth without immediately calculating how to pay it back.\n\nThank you for all the quiet ways you held others together in 2026. Tonight, let yourself be held, too.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['caregivers', 'strength', 'gratitude'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT05000000000002',
                        'title' => 'Softness Is Not the Opposite of Strength',
                        'body' => "It takes quiet courage to stay kind after a year that tested your patience.\n\nYou did not harden, even when it would have been easier to stop caring. That tenderness you protect beneath your resilience is one of the rarest gifts a person can carry.\n\nLet your guard down for a little while this holiday. You have earned a gentle season.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['resilience', 'kindness', 'rest'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT05000000000003',
                        'title' => 'You Are Allowed to Ask for Help',
                        'body' => "Think of how glad you feel whenever someone you love trusts you enough to let you help them.\n\nRemember that the people in your corner feel that exact same warmth when you let them show up for you. Sharing a burden does not make you less capable—it lets community do what community was made for.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['community', 'support', 'trust'],
                    ],
                ],
            ],
            [
                'slug' => 'new-beginnings',
                'name' => 'New Beginnings',
                'description' => 'Fresh pages, steady hope, and grounded blessings for stepping into 2027.',
                'sort_order' => 6,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT06000000000001',
                        'title' => 'Bring Only What Belongs in 2027',
                        'body' => "Standing at the edge of a new year is like packing for a crisp morning walk.\n\nYou do not have to carry every regret, old hurry, or outgrown expectation across midnight with you. Keep the lessons that made you wiser, the friendships that warmed your days, and the quiet courage that got you this far—and leave the rest in the snow of 2026.\n\nMay 2027 greet you with open skies and steady joy.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['2027', 'renewal', 'fresh-start'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT06000000000002',
                        'title' => 'It Is Never Too Late to Begin Again',
                        'body' => "New beginnings do not belong only to people starting from scratch at twenty. They belong to anyone willing to turn a clean page with honest hands.\n\nWhether you are starting a new craft, rebuilding a routine, moving toward a quieter pace, or simply choosing to hope again—your timing is right on time.\n\nWelcome to a fresh chapter.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['renewal', 'courage', 'chapters'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT06000000000003',
                        'title' => 'A Blessing for Ordinary Days Ahead',
                        'body' => "Fireworks are bright for ten minutes, yet a good year is built inside ordinary Tuesdays.\n\nMy wish for your 2027 is simple: unhurried breakfasts, work that respects your peace, laughter that catches you by surprise, and moments of quiet gratitude when you look around and realize how far you have come.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['new-year', 'gratitude', 'peace'],
                    ],
                ],
            ],
            [
                'slug' => 'christmas-greetings',
                'name' => 'Christmas Greetings',
                'description' => 'Timeless seasonal warmth, peace, and joyful holiday wishes for every home.',
                'sort_order' => 7,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT07000000000001',
                        'title' => 'May Your Home Be Warm and Unhurried',
                        'body' => "Merry Christmas, dear traveler.\n\nMay this season bring light into every corner that felt dim this year, laughter around every table you gather at, and quiet peace that lingers long after the lanterns are tucked away.\n\nWherever this Christmas finds you, may warmth find you there too.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['christmas', 'peace', 'warmth'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT07000000000002',
                        'title' => 'The Best Gifts Never Fit Inside Paper',
                        'body' => "Years from now, nobody remembers whether every ribbon was symmetrical or every dish arrived on time.\n\nWhat stays is the warmth of being welcomed in from the cold, the familiar voices in the next room, and the small thoughtful gestures that quietly say: I am glad you are here.\n\nWishing you a sincere, memorable Christmas 2026.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['christmas', 'presence', 'memories'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT07000000000003',
                        'title' => 'Peace on This December Night',
                        'body' => "Step outside the noise for a moment and let the season be simple again.\n\nA warm light in a window, a heartfelt greeting shared across the street or across the ocean, a quiet pause to be thankful for another year—sometimes that is the purest magic Christmas has to offer.\n\nMerry Christmas to you and everyone you hold dear.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['christmas', 'joy', 'season'],
                    ],
                ],
            ],
            [
                'slug' => 'love-and-appreciation',
                'name' => 'Love and Appreciation',
                'description' => 'Reminders of the quiet good you bring into the lives of the people around you.',
                'sort_order' => 8,
                'letters' => [
                    [
                        'public_id' => '01JFV2026CAT08000000000001',
                        'title' => 'Your Kindness Travels Farther Than You See',
                        'body' => "There are moments from this past year you have already forgotten—a patient reply, an encouraging message, a small favor offered without hesitation—that someone else still remembers warmly.\n\nYou rarely get to witness every ripple of your own goodness. Still, it is real, and it made someone’s ordinary day noticeably lighter.\n\nThank you for bringing that warmth into the world.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['appreciation', 'kindness', 'impact'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT08000000000002',
                        'title' => 'You Are Easier to Appreciate Than You Realize',
                        'body' => "It is easy to notice our own flaws and overlook the quiet qualities others cherish about us.\n\nThe way you listen, the care you put into small details, the way you remember things that matter to the people around you—those are not tiny traits. They are the reason people feel safer and warmer when you walk into a room.\n\nNever underestimate how deeply your presence matters.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['love', 'worth', 'presence'],
                    ],
                    [
                        'public_id' => '01JFV2026CAT08000000000003',
                        'title' => 'Grateful That Our Paths Crossed in 2026',
                        'body' => "In a busy year full of fast feeds and hurried calendars, taking a moment to pause and read a letter with an open heart is its own kind of gift.\n\nThank you for visiting HolidayVerse, for carrying kindness through 2026, and for sharing this little glowing winter village with strangers and friends alike.\n\nMay love meet you in big celebrations and tiny everyday surprises all year long.",
                        'attribution' => 'HolidayVerse Editorial Desk',
                        'tags' => ['gratitude', 'love', 'community'],
                    ],
                ],
            ],
        ];

        foreach ($catalog as $catData) {
            $category = LetterCategory::query()->updateOrCreate(
                ['slug' => $catData['slug']],
                [
                    'name' => $catData['name'],
                    'description' => $catData['description'],
                    'sort_order' => $catData['sort_order'],
                    'is_active' => true,
                ],
            );

            foreach ($catData['letters'] as $letterData) {
                Letter::query()->updateOrCreate(
                    ['public_id' => $letterData['public_id']],
                    [
                        'category_id' => $category->id,
                        'title' => $letterData['title'],
                        'body' => $letterData['body'],
                        'attribution' => $letterData['attribution'],
                        'tags' => $letterData['tags'],
                        'status' => LetterStatus::Published->value,
                        'reviewed_at' => $publishedAt,
                        'published_at' => $publishedAt,
                    ],
                );
            }
        }
    }
}

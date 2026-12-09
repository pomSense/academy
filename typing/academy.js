// IDs, lesson order and question order are stable within this saved course version.
export const SUBJECTS = ['computers', 'math'];
export const LEVELS = ['beginner', 'intermediate', 'expert'];
const modes = ['adult', 'kids'];
const numeric = (prompt, solution, explanation) => ({
  kind: 'input',
  prompt,
  solution,
  explanation,
});
const choose = (prompt, options, solution, explanation) => ({
  kind: 'choice',
  prompt,
  options: options.split('|'),
  solution,
  explanation,
});
const lesson = (title, intro, ...questions) => ({ title, intro, questions });
const guidedLesson = (title, intro, hint, ...questions) => ({
  ...lesson(title, intro, ...questions),
  hint,
});

const courses = {
  adult: {
    math: [
      [
        guidedLesson(
          'Everyday totals',
          'Line up the decimal points when adding prices. Subtract the price from the money paid to find change.',
          'Sketch a receipt with one row per item. Put dollars and cents in separate columns, then label the amount paid and the change if the question asks for them.',
          numeric(
            'Two items cost $4.25 and $2.25. What is the total in dollars?',
            6.5,
            'Four dollars plus two dollars is six. Two quarters add another fifty cents, for $6.50.',
          ),
          numeric(
            'You pay $10 for a $7.25 lunch. How much change do you get in dollars?',
            2.75,
            'Count up from $7.25 to $8, then to $10. That is $0.75 plus $2, or $2.75.',
          ),
          numeric(
            'Three notebooks cost $4 each. What is their total cost in dollars?',
            12,
            'Three equal groups of $4 cost 3 × 4 = $12.',
          ),
        ),
        lesson(
          'Reading time',
          'An hour contains 60 minutes. To cross an hour, count to the next hour first, then add the remaining minutes.',
          numeric(
            'A class starts at 9:45 and ends at 10:15. How many minutes is it?',
            30,
            'There are 15 minutes to 10:00 and another 15 to 10:15, for 30 minutes.',
          ),
          numeric(
            'A recipe needs 1 hour and 20 minutes. How many minutes is that?',
            80,
            'One hour adds 60 minutes to the remaining 20, for a total of 80.',
          ),
          numeric(
            'Three appointments take 15 minutes each. How many minutes should you set aside?',
            45,
            'Multiply 3 × 15 to get 45 minutes.',
          ),
        ),
        lesson(
          'Measure and share',
          'Divide when splitting something evenly. Convert measurements to the same unit before comparing them.',
          numeric(
            'Share 18 apples equally among 6 bags. How many go in each bag?',
            3,
            '18 ÷ 6 = 3 apples per bag.',
          ),
          numeric(
            'A shelf is 150 centimetres long. How many metres is that?',
            1.5,
            'A metre is 100 centimetres, so 150 ÷ 100 = 1.5 metres.',
          ),
          numeric(
            'A two-cup recipe serves four. How many cups make eight servings?',
            4,
            'Eight servings is twice four, so double two cups to four.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Percentages',
          'Percent means out of 100. Ten percent is one tenth. A 25% discount removes one quarter of the original price.',
          'Label the starting amount 100%. For a discount, sketch the slice taken away. For an increase, compare the extra amount with the starting amount.',
          numeric(
            'What is 10% of $80 in dollars?',
            8,
            'Divide 80 by ten to get $8.',
          ),
          numeric(
            'A $40 jacket is reduced by 25%. What is its new price in dollars?',
            30,
            'One quarter of $40 is $10. Subtract $10 from $40 to pay $30.',
          ),
          numeric(
            'A group grows from 40 to 50 people. What is the percentage increase?',
            25,
            'The increase of 10 is one quarter of the original 40, or 25%.',
          ),
        ),
        lesson(
          'Compare unit prices',
          'Divide price by quantity to get a price per unit. Compare the same unit and use the unrounded values when possible.',
          numeric(
            'Three kilograms cost $9. What is the price per kilogram in dollars?',
            3,
            '$9 ÷ 3 kg gives $3 per kg.',
          ),
          choose(
            'Which pack has the lowest cost per litre?',
            '2 L for $5|3 L for $6|4 L for $10',
            1,
            'The prices per litre are $2.50, $2.00 and $2.50. The 3 L pack costs least per litre.',
          ),
          numeric(
            'At $1.80 per litre, what do 2.5 litres cost in dollars?',
            4.5,
            'Two litres cost $3.60 and half a litre costs $0.90, totalling $4.50.',
          ),
        ),
        lesson(
          'Read a data set',
          'The mean is the sum divided by the count. The median is the middle of the ordered data. The range measures its spread.',
          numeric(
            'For the values 2, 4, 6 and 8, what is the mean?',
            5,
            'The sum is 20 and there are four values, so 20 ÷ 4 = 5.',
          ),
          numeric(
            'The ordered values are 3, 4, 6, 7 and 20. What is the median?',
            6,
            'The middle (third) value is 6.',
          ),
          numeric(
            'Temperatures were 11, 18 and 15 degrees. What is their range?',
            7,
            'The largest minus the smallest is 18 − 11 = 7.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Work backwards',
          'Reverse the operations in a formula, in reverse order. Dividing two sides by the same nonzero value preserves equality.',
          'Write the operations as arrows leading from the unknown amount to the final amount. Follow the arrows back, undoing the last operation first.',
          numeric(
            'A fee is $5 plus $3 per visit. A bill of $32 corresponds to how many visits?',
            9,
            'Remove the fixed $5 first. The remaining $27 pays for 27 ÷ 3 = 9 visits.',
          ),
          numeric(
            'After a 20% discount you pay $48. What was the original price in dollars?',
            60,
            'The $48 is 80% of the original. Divide 48 by 0.8 to get $60.',
          ),
          numeric(
            'A device reports 2x + 7 = 31. What is x?',
            12,
            'Subtract 7 from each side, then divide 24 by 2.',
          ),
        ),
        lesson(
          'Weighted averages',
          'When groups differ in size, combine their totals before dividing. A straight average of group averages can mislead.',
          numeric(
            'Two orders average 10 items and three average 20. What is the overall average?',
            16,
            'The totals are 2 × 10 = 20 and 3 × 20 = 60. Divide 80 by 5 to get 16.',
          ),
          numeric(
            'A project is weighted 75% and a quiz 25%. Scores are 80 and 100. What is the weighted score?',
            85,
            '0.75 × 80 plus 0.25 × 100 is 60 + 25 = 85.',
          ),
          choose(
            'Which figure measures how quickly all requests finished on average?',
            'Average of unweighted team means|Total duration divided by total request count|Longest duration',
            1,
            'Dividing summed durations by the total number of requests gives every request the same weight.',
          ),
        ),
        lesson(
          'Probability and evidence',
          'Probability equals favourable outcomes divided by equally likely outcomes. When events are independent, multiply their probabilities.',
          numeric(
            'A fair die has six faces. What percentage of rolls show an even number?',
            50,
            'Three outcomes (2, 4, 6) out of six is one half, or 50%.',
          ),
          numeric(
            'Two fair coins are tossed independently. What percentage of outcomes are both heads?',
            25,
            'One half times one half is one quarter, or 25%.',
          ),
          numeric(
            'Out of 80 deliveries, 12 were late. What percentage arrived on time?',
            85,
            '68 arrived on time. 68 ÷ 80 × 100 = 85%.',
          ),
        ),
      ],
    ],
    computers: [
      [
        guidedLesson(
          'Point, open and type',
          'A pointer selects things on screen. A text cursor marks where typing will appear. Tab moves keyboard focus between controls.',
          'Look for the outline around a button or the blinking line in a text box. Decide whether you need to move to another control, place the text cursor, or activate a button.',
          choose(
            'A form has Name and Email boxes. Which key usually moves from Name to Email?',
            'Tab|Caps Lock|Backspace',
            0,
            'Tab moves focus to the next control in the form.',
          ),
          choose(
            'You want to insert a word halfway through a sentence. Where do you click first?',
            'The window title|Where the new word should go|The file icon',
            1,
            'Clicking between words places the text cursor at that point.',
          ),
          choose(
            'Which action usually opens a selected button from the keyboard?',
            'Press Shift|Press Delete|Press Enter',
            2,
            'Enter activates most focused buttons. Space also activates many buttons.',
          ),
        ),
        lesson(
          'Files and folders',
          'A file contains a document, picture or other data. A folder groups files. A useful filename tells you what is inside.',
          choose(
            'You want all of your trip receipts together. What would you create?',
            'A folder named Trip receipts|An unnamed copy|A second desktop',
            0,
            'A named folder holds related files together.',
          ),
          choose(
            'Which name will help you find a train receipt later?',
            'image-final|Train receipt May 12.pdf|new-file',
            1,
            'The specific name identifies the item and its date.',
          ),
          choose(
            'Where do you normally look first for a document you just downloaded?',
            'Trash|Contacts|Downloads',
            2,
            'Browsers usually place downloaded files in Downloads unless another location was selected.',
          ),
        ),
        lesson(
          'Find your way online',
          'A browser opens websites. Its address bar shows the current address and can accept a new one. Tabs keep several pages open.',
          choose(
            'Where can you type a known website address?',
            'Address bar|Volume slider|Bookmark title',
            0,
            'The address bar accepts a web address directly.',
          ),
          choose(
            'You want to read a link while keeping your current page open. What helps?',
            'Delete history|Open it in a new tab|Close the browser',
            1,
            'A new tab preserves the first page and opens the second alongside it.',
          ),
          choose(
            'Which browser control returns to the previous page in the same tab?',
            'Reload|New window|Back',
            2,
            'Back follows that tab’s navigation history.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Share with the right access',
          'Choose access for the recipient’s task. Viewers can read, commenters can suggest, and editors can change the document.',
          'Write down who needs the document and what they need to do with it. Pick the narrowest audience and permission that let them finish that task.',
          choose(
            'A friend only needs to read the final timetable. Which permission fits?',
            'Editor|Viewer|Owner',
            1,
            'Viewer allows reading without changing the timetable.',
          ),
          choose(
            'You want feedback in the margins without edits to the text. Choose a role.',
            'Commenter|Owner|Public editor',
            0,
            'Commenter allows feedback while retaining control over the text.',
          ),
          choose(
            'Who should receive a family document meant for two people?',
            'Anyone with the link|Anyone who searches|Only those two named accounts',
            2,
            'Inviting the named accounts limits access to the intended readers.',
          ),
        ),
        lesson(
          'Use a spreadsheet',
          'A cell address combines a column letter and a row number. Formulas begin with an equals sign. A range like A1:A3 includes both ends.',
          choose(
            'Which address means column C, row 4?',
            '4C|C4|C:4',
            1,
            'Columns come first in a cell address, so this cell is C4.',
          ),
          choose(
            'Which formula adds the values in A1 and B1?',
            '=A1+B1|A1:B1.txt|A1 B1',
            0,
            'The equals sign starts a formula and the plus sign adds the two cells.',
          ),
          numeric(
            'A1, A2 and A3 contain 5, 7 and 8. What does =SUM(A1:A3) return?',
            20,
            'The inclusive range includes all three cells and 5 + 7 + 8 = 20.',
          ),
        ),
        lesson(
          'Recover your work',
          'Undo reverses recent edits. Version history can recover an older saved version. A separate backup helps if the original disappears.',
          choose(
            'You accidentally delete a sentence a moment ago. What is the simplest recovery?',
            'Restart the computer|Undo|Empty the trash',
            1,
            'Undo reverses the recent edit.',
          ),
          choose(
            'A shared file changed yesterday. Where can you inspect an older saved copy?',
            'Version history|Screen brightness|Address book',
            0,
            'Version history lists saved versions and often allows a restore.',
          ),
          choose(
            'Which backup helps if the computer itself is lost?',
            'Another folder on that disk|A desktop shortcut|A separate protected backup',
            2,
            'A genuinely separate backup survives loss of the original device.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Clean and compare records',
          'Choose a stable identifier for each record. Make categories consistent before filtering, counting or matching rows.',
          'Try the rule on two example rows first. Check which field identifies the person, how equivalent labels are written, or which side of the cutoff each quantity falls on.',
          choose(
            'Two customers share the same name. Which field best distinguishes their records?',
            'First name|Record ID|City',
            1,
            'A unique record ID can identify a person even if names or addresses overlap.',
          ),
          choose(
            'One column contains NY, N.Y. and New York. What helps group those rows correctly?',
            'Standardize the values first|Sort by text length|Remove the column heading',
            0,
            'Normalizing equivalent values lets a filter group them consistently.',
          ),
          numeric(
            'A filter keeps rows with a quantity greater than 3. For 3, 4, 7, 2 and 5, how many survive?',
            3,
            'Only 4, 7 and 5 are greater than 3.',
          ),
        ),
        lesson(
          'Design a repeatable workflow',
          'A condition selects what happens next. A test case checks one example. Repeating an operation should be safe where duplicates matter.',
          choose(
            'A rule marks a request urgent when days left is below 2. Which input tests the exact boundary?',
            '90|12|2',
            2,
            'With 2 days left the rule is false. Try 1 as well to check the other side.',
          ),
          choose(
            'A reminder service skips IDs it already sent. Which ID should a retry use?',
            'A fresh random ID|The original reminder ID|The current date instead',
            1,
            'Reusing the original ID lets the service recognize the same reminder and skip a second send.',
          ),
          numeric(
            'For each of 3 folders you process 4 new files. How many files are processed?',
            12,
            'The inner action runs four times for each of the three folders: 3 × 4 = 12.',
          ),
        ),
        lesson(
          'Inspect a result',
          'A small sample and a known expected answer help test a process. Keep the original data so an accidental change is reversible.',
          choose(
            'You have a new formula for 10,000 rows. What is a good first check?',
            'Apply it everywhere without comparing|Delete the old values|Test a few known rows and edge cases',
            2,
            'Small known examples reveal errors before a broad change.',
          ),
          choose(
            'A report suddenly has twice as many rows after joining two lists. What should you inspect?',
            'Whether the join keys are unique|The display brightness|The file icon colour',
            0,
            'Repeated keys can produce multiple matching rows in a join.',
          ),
          choose(
            'You need to verify that a backup can restore work. What provides the best evidence?',
            'Its filename|A restore into a separate location and content check|Its icon',
            1,
            'A test restore confirms that the stored data is readable and complete.',
          ),
        ),
      ],
    ],
  },
  kids: {
    math: [
      [
        guidedLesson(
          'Count the collection',
          'Count each object once. Joining two groups means adding. Taking objects away means subtracting.',
          'Start by saying the number in the first pile. Put up one finger for each object you add and count on. Fold fingers down and count back when objects leave.',
          numeric(
            'You have 4 blue buttons and 3 green buttons. How many altogether?',
            7,
            'Start at 4 and count three more: 5, 6, 7.',
          ),
          numeric(
            'A basket holds 9 shells. You give away 2. How many remain?',
            7,
            'Count back from 9 twice to reach 7.',
          ),
          numeric(
            'There are 5 stars on one page and 5 on the next. How many stars in all?',
            10,
            'Five and five is a pair of fives, totalling 10.',
          ),
        ),
        lesson(
          'Build tens and ones',
          'Ten ones can be swapped for one ten. In 24, the 2 means two tens and the 4 means four ones.',
          numeric(
            'Three tens and five ones make which number?',
            35,
            'Three tens are 30. Add 5 ones to make 35.',
          ),
          numeric(
            'In 46, how many tens are there?',
            4,
            '46 splits into four tens and six ones.',
          ),
          choose(
            'Which number is greatest?',
            '29|42|38',
            1,
            '42 has four tens. The others have only two or three tens.',
          ),
        ),
        lesson(
          'Patterns and groups',
          'A pattern repeats a rule. Equal groups have the same number in each group. Skip-counting adds equal groups quickly.',
          numeric(
            'What comes next in 2, 4, 6, 8, …?',
            10,
            'The rule adds 2 each time, so 8 + 2 = 10.',
          ),
          numeric(
            'Four pairs of socks contain how many socks?',
            8,
            'Each pair has two socks. Count 2, 4, 6, 8.',
          ),
          numeric(
            'Twelve beads are shared equally between three strings. How many per string?',
            4,
            'Four beads on each of three strings use all twelve.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Multiply and divide',
          'Multiplication counts equal groups. Division undoes multiplication. Knowing that 5 × 3 = 15 also tells you 15 ÷ 3 = 5.',
          'Draw one box for each shelf, pile, or row. Put a dot in each box in turn so each group stays the same size.',
          numeric(
            'Five shelves hold 4 books each. How many books?',
            20,
            'Five groups of four make 20 books.',
          ),
          numeric(
            'Split 24 cards into 6 equal piles. How many cards per pile?',
            4,
            '6 × 4 = 24, so each pile contains 4 cards.',
          ),
          numeric(
            'You make three rows of 6 tiles, then add two more tiles. How many tiles in all?',
            20,
            'Three rows of six give 18. Add 2 to get 20.',
          ),
        ),
        lesson(
          'Pieces of a whole',
          'A fraction describes equal parts. Its denominator counts the parts in a whole and its numerator counts the parts you have.',
          choose(
            'A pizza is cut into 8 equal slices. Which fraction is 2 slices?',
            '2/8|8/2|2/6',
            0,
            'You have two of the eight equal slices, so the fraction is 2/8.',
          ),
          numeric(
            'One quarter of 12 marbles is how many marbles?',
            3,
            'Divide the 12 marbles into four equal groups of 3.',
          ),
          choose(
            'Which fraction is equal to one half?',
            '1/4|3/6|2/6',
            1,
            'Three of six equal parts is halfway through the whole.',
          ),
        ),
        lesson(
          'Shape detectives',
          'Perimeter measures the distance around a shape. Area counts the square units covering its inside. A rectangle has two pairs of equal sides.',
          numeric(
            'A rectangle is 4 cm long and 3 cm wide. What is its area in square centimetres?',
            12,
            'Four rows of three unit squares cover the rectangle: 4 × 3 = 12.',
          ),
          numeric(
            'What is the perimeter of that 4 cm by 3 cm rectangle in centimetres?',
            14,
            'Around the outside is 4 + 3 + 4 + 3 = 14 cm.',
          ),
          numeric(
            'A square has sides 5 cm long. How many centimetres around the outside?',
            20,
            'Four equal sides of 5 cm make 20 cm.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Ratios in the kitchen',
          'A ratio compares amounts. To keep a recipe tasting the same, multiply or divide every ingredient by the same number.',
          'Draw a row for one batch and a second row for your recipe. Label each ingredient, then look for a change that keeps the amounts in step.',
          numeric(
            'Use 2 cups of oats for every 3 cups of raisins. With 4 cups of oats, how many cups of raisins?',
            6,
            'Four is twice two. Double the raisins from 3 cups to 6.',
          ),
          numeric(
            'Juice uses 1 part syrup to 4 parts water. With 12 cups of water, how many cups of syrup?',
            3,
            'The water has been multiplied by 3, so multiply the syrup by 3 too.',
          ),
          numeric(
            'Mix 3 cups of red paint with 2 cups of blue paint. What percentage of the 5-cup mixture is red?',
            60,
            'Three fifths is 3 ÷ 5 = 0.6, which is 60%.',
          ),
        ),
        lesson(
          'Mystery numbers',
          'A mystery number stands for a value you can work out. Undo the last operation first, then check the answer in the original puzzle.',
          numeric(
            'I double a number and add 3 to get 17. What was my number?',
            7,
            'Subtract 3 from 17, then halve 14 to find 7.',
          ),
          numeric(
            'A number divided by 4 is 6. What is the number?',
            24,
            'Undo division by 4 by multiplying 6 by 4.',
          ),
          numeric(
            'Three equal bags and two loose counters total 20 counters. How many per bag?',
            6,
            'Take away the two loose counters. The remaining 18 split equally between three bags.',
          ),
        ),
        lesson(
          'Make sense of chance',
          'For equally likely choices, compare the number of winning choices with the total. More trials can give a clearer picture of a pattern.',
          choose(
            'A bag holds 2 red and 6 blue beads. Which colour is more likely on one random pick?',
            'Red|Blue|They are equally likely',
            1,
            'Six of the eight beads are blue, so blue has more ways to be picked.',
          ),
          numeric(
            'A spinner has 8 equal sections and 2 are yellow. What percentage of the sections are yellow?',
            25,
            '2 out of 8 simplifies to 1 out of 4, or 25%.',
          ),
          numeric(
            'You score 4, 8 and 6 points in three rounds. What is your mean score?',
            6,
            'Add the scores to get 18, then divide by 3 rounds.',
          ),
        ),
      ],
    ],
    computers: [
      [
        guidedLesson(
          'Meet your controls',
          'The mouse or trackpad moves a pointer. Click once to choose. A keyboard lets you type and move between controls.',
          'Picture what you want to change. Are you choosing a picture, leaving a gap between words, or moving the highlight to another button?',
          choose(
            'You want to choose a picture on the screen. What do you do?',
            'Point to it and click once|Press the power button|Turn up the sound',
            0,
            'The pointer shows what you are choosing. A click selects it.',
          ),
          choose(
            'Which key makes a gap between two words?',
            'Enter|Space|Escape',
            1,
            'The long space bar adds one space between words.',
          ),
          choose(
            'Which key can move focus to the next button?',
            'Caps Lock|Backspace|Tab',
            2,
            'Tab moves the focus outline between buttons and fields.',
          ),
        ),
        lesson(
          'Save your creations',
          'A file stores something you made. A folder holds files. A clear name helps you find your work again.',
          choose(
            'You have finished a digital drawing. Which action keeps it for later?',
            'Save|Mute|Zoom out',
            0,
            'Save stores your drawing as a file.',
          ),
          choose(
            'Which is a helpful name for a drawing of a red kite?',
            'Untitled 7|Red kite drawing|Thing',
            1,
            'Red kite drawing tells you what the file contains.',
          ),
          choose(
            'Where could you group drawings from art club?',
            'A volume control|A search button|An Art club folder',
            2,
            'A folder keeps the club drawings together.',
          ),
        ),
        lesson(
          'Explore a browser',
          'A website has pages linked together. A browser tab holds a page. If a site asks for your private information, pause and ask a trusted adult.',
          choose(
            'Which control reopens the page you just left in the same tab?',
            'Back|Mute|Print',
            0,
            'Back returns to the previous page in that tab.',
          ),
          choose(
            'A new game asks for your home address. What is a good next step?',
            'Type it quickly|Pause and ask a trusted adult|Share a friend’s address',
            1,
            'A trusted adult can help decide whether a site needs that information.',
          ),
          choose(
            'You want to keep two web pages open. What can you use?',
            'Two passwords|Two keyboards|Two tabs',
            2,
            'Each tab can hold a different page.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Build a set of steps',
          'An algorithm is a set of instructions in order. A computer follows the instructions you give it, even when one is missing.',
          'Pretend to be the character and act out one instruction at a time. At each step, check whether you already have everything you need.',
          choose(
            'A drawing app should make a blue line. Which instruction should come before drawing?',
            'Choose blue|Save the finished picture|Close the app',
            0,
            'Choose the colour before you draw the line.',
          ),
          numeric(
            'A turtle goes forward 2 squares, then 3 squares, in the same direction. How many squares total?',
            5,
            'The turtle follows both steps: 2 + 3 = 5.',
          ),
          choose(
            'A character collects a key before it opens the door. What happens if you put Open door first?',
            'It always works|The key may still be missing|The door moves',
            1,
            'The order matters because the open-door step needs the key first.',
          ),
        ),
        lesson(
          'Loops and choices',
          'A loop repeats steps. A condition chooses between actions depending on whether something is true.',
          numeric(
            'Repeat “draw one star” 5 times. How many stars appear?',
            5,
            'One star for each of five repeats makes five stars.',
          ),
          choose(
            'Which instruction uses a condition?',
            'Move forward|Draw a circle|If touching water, jump',
            2,
            'The jump happens only when the touching-water condition is true.',
          ),
          numeric(
            'A loop repeats 3 times. Each repeat draws 2 circles. How many circles are drawn?',
            6,
            'Three groups of two circles make six.',
          ),
        ),
        lesson(
          'Tables tell stories',
          'Each row in a table can describe one item. Each column describes the same feature for every item. Filters show only matching rows.',
          choose(
            'A pet table has columns Name, Animal and Age. Where would you enter “cat”?',
            'Age|Animal|Name',
            1,
            'Cat describes what kind of animal the pet is.',
          ),
          numeric(
            'A table lists ages 2, 5, 7 and 3. How many rows remain if you show ages over 4?',
            2,
            'Only the rows for ages 5 and 7 match.',
          ),
          choose(
            'Which command puts names in alphabetical order?',
            'Sort A to Z|Zoom in|Change font',
            0,
            'Sorting A to Z arranges names alphabetically.',
          ),
        ),
      ],
      [
        guidedLesson(
          'Test and debug',
          'A bug is a difference between what you expect and what actually happens. Use small examples, especially at the edge of a rule.',
          'Try being the computer. Pick a small example, predict what should happen, and run the steps. Where do the prediction and what you see first differ?',
          choose(
            'A game awards a star for scores of at least 10. Which pair tests the boundary?',
            '50 and 60|9 and 10|1 and 2',
            1,
            'Nine should miss the star and ten should earn it.',
          ),
          numeric(
            'Your program should draw 8 squares but draws 6. How many squares are missing?',
            2,
            'Compare the expected 8 with the actual 6 to find a gap of 2.',
          ),
          choose(
            'After fixing a bug, how do you check the change?',
            'Rename the file only|Hide the wrong result|Repeat the failing example and a working example',
            2,
            'Both checks show whether you fixed the problem and preserved working behaviour.',
          ),
        ),
        lesson(
          'Messages and networks',
          'A network passes messages between devices. A message can be split into pieces, sent along a route, then put back in order.',
          choose(
            'Why number the pieces of a long message?',
            'To rebuild them in order|To make them colourful|To hide their length',
            0,
            'Numbering lets the receiver place each piece back in its intended position.',
          ),
          choose(
            'Pieces 1, 2 and 4 arrive. Which instruction makes sense?',
            'Throw away the entire device|Ask for piece 3|Rename piece 4 as 3',
            1,
            'The sequence reveals that piece 3 is missing.',
          ),
          numeric(
            'A message needs 12 pieces. If 9 distinct pieces arrive, how many are still missing?',
            3,
            '12 − 9 = 3 pieces still need to arrive.',
          ),
        ),
        lesson(
          'Track a changing value',
          'A variable stores a value. Follow each instruction in order and write down its new value after every change.',
          numeric(
            'Score begins at 3. Add 4, then double it. What is the final score?',
            14,
            '3 + 4 is 7, and doubling 7 gives 14.',
          ),
          numeric(
            'Lives starts at 5. A loop subtracts 1 three times. How many lives remain?',
            2,
            'Count the updates: 5 → 4 → 3 → 2.',
          ),
          choose(
            'A counter is 0. Repeat “add 2” until the counter is at least 5. Where does it stop?',
            '4|5|6',
            2,
            'The values after each update are 2, 4 and 6. Six is the first value at least 5.',
          ),
        ),
      ],
    ],
  },
};

const diagnostics = {
  adult: {
    math: [
      numeric(
        'Four packs contain 3 bottles each. How many bottles?',
        12,
        'Four groups of three contain twelve bottles.',
      ),
      numeric(
        'You pay $5 for an item priced at $1.50. How much is your change in dollars?',
        3.5,
        '$5.00 − $1.50 = $3.50.',
      ),
      numeric(
        'A $75 item has a 20% discount. How many dollars do you save?',
        15,
        'One fifth of $75 is $15.',
      ),
      numeric(
        'Five litres cost $12.50. What is the price per litre in dollars?',
        2.5,
        'Divide 12.50 by 5 to get $2.50 per litre.',
      ),
      numeric(
        'A fare is $2 plus $3 per kilometre. How many kilometres cost $29?',
        9,
        'Subtract the $2 fixed fee and divide $27 by $3 per kilometre.',
      ),
      numeric(
        'Three boxes average 10 items and two average 15. What is the overall mean?',
        12,
        'There are 30 + 30 = 60 items across five boxes. 60 ÷ 5 = 12.',
      ),
    ],
    computers: [
      choose(
        'Which tool groups documents about the same topic?',
        'A folder|A volume slider|A mouse pointer',
        0,
        'A folder can contain related files.',
      ),
      choose(
        'Where can you enter a known website address?',
        'Trash|Browser address bar|Printer queue',
        1,
        'The browser can navigate directly to the address you enter.',
      ),
      choose(
        'Which sharing role allows reading without changing the document?',
        'Editor|Owner|Viewer',
        2,
        'Viewer access allows reading without editing.',
      ),
      numeric(
        'A1 and A2 contain 6 and 9. What does =SUM(A1:A2) return?',
        15,
        'The range includes both cells: 6 + 9 = 15.',
      ),
      choose(
        'What makes a reliable key for matching records across two lists?',
        'A unique, stable ID|A text colour|A first name',
        0,
        'A unique, stable ID matches the intended record even when descriptive fields overlap.',
      ),
      choose(
        'A rule activates at 20 or higher. Which two values test its lower boundary?',
        '2 and 3|19 and 20|60 and 80',
        1,
        '19 should leave the rule off. 20 should activate it.',
      ),
    ],
  },
  kids: {
    math: [
      numeric(
        'There are 5 red cubes and 4 green cubes. How many cubes altogether?',
        9,
        'Start at 5 and count up four to reach 9.',
      ),
      numeric(
        'What number has 2 tens and 6 ones?',
        26,
        'Two tens make 20. Six more makes 26.',
      ),
      numeric(
        'Each of 4 teams has 6 players. How many players altogether?',
        24,
        'Four groups of six make 24.',
      ),
      choose(
        'Which fraction is equal to one half?',
        '1/3|4/8|2/3',
        1,
        'Four out of eight equal pieces is half the whole.',
      ),
      numeric(
        'Two scoops of yellow paint match 3 of blue. If yellow increases to 6 scoops, how many blue scoops match?',
        9,
        'The yellow amount tripled. Triple three blue scoops to nine.',
      ),
      numeric(
        'Double my number and add 1 to get 19. What is my number?',
        9,
        'Subtract 1 to get 18, then halve it to get 9.',
      ),
    ],
    computers: [
      choose(
        'Which key separates two words?',
        'Enter|Space|Shift',
        1,
        'Space adds a gap between words.',
      ),
      choose(
        'Which action keeps a drawing to reopen tomorrow?',
        'Mute|Zoom|Save',
        2,
        'Saving stores a file you can reopen.',
      ),
      numeric(
        'Repeat “draw two stars” four times. How many stars appear?',
        8,
        'Four groups of two stars make eight.',
      ),
      choose(
        'Which step only happens when a condition is true?',
        'If the key is found, open the gate|Draw a line|Turn right',
        0,
        'The gate opens only when the key has been found.',
      ),
      numeric(
        'Score starts at 2, then triples, then gains 4. What is the final score?',
        10,
        'Two tripled is six. Add four to get ten.',
      ),
      choose(
        'A game advances at 5 points or more. Which scores test that boundary?',
        '20 and 30|4 and 5|0 and 1',
        1,
        'Four should stay on the current level and five should advance.',
      ),
    ],
  },
};

const titleCase = (word) => word[0].toUpperCase() + word.slice(1);
const bounded = (n, max) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;
const isLevel = (level) => LEVELS.includes(level);
function band(mode, subject, level) {
  return courses[mode][subject][LEVELS.indexOf(level)];
}

export function getLessonContent(mode, subject, level, oneBasedLessonNumber) {
  if (
    !modes.includes(mode) ||
    !SUBJECTS.includes(subject) ||
    !isLevel(level) ||
    !Number.isInteger(oneBasedLessonNumber)
  )
    return null;
  return band(mode, subject, level)[oneBasedLessonNumber - 1] || null;
}
const freshRun = () => ({ answers: [], phase: 'question' });
function newTrack(mode, subject) {
  const levels = {};
  for (const id of LEVELS) {
    levels[id] = {
      index: 0,
      best: band(mode, subject, id).map(() => 0),
      run: freshRun(),
    };
  }
  return {
    level: null,
    recommendation: null,
    placement: null,
    levels,
    workshops: { completions: 0, best: 0 },
  };
}
export function createAcademy() {
  const tracks = {};
  for (const m of modes) {
    tracks[m] = {};
    for (const s of SUBJECTS) tracks[m][s] = newTrack(m, s);
  }
  return { version: 1, tracks };
}

function restoreRun(raw, count) {
  if (
    !raw ||
    !['question', 'feedback', 'result'].includes(raw.phase) ||
    !Array.isArray(raw.answers) ||
    raw.answers.length > count ||
    !raw.answers.every((a) => typeof a === 'boolean')
  )
    return freshRun();
  if (
    (raw.phase === 'feedback' && !raw.answers.length) ||
    (raw.phase === 'question' && raw.answers.length >= count) ||
    (raw.phase === 'result' && raw.answers.length !== count)
  )
    return freshRun();
  return { phase: raw.phase, answers: [...raw.answers] };
}
const needed = (questions) => Math.ceil((questions.length * 2) / 3);
export function restoreAcademy(raw) {
  const state = createAcademy();
  if (!raw || raw.version !== 1) return state;
  for (const mode of modes)
    for (const subject of SUBJECTS) {
      const dest = state.tracks[mode][subject],
        src = raw.tracks?.[mode]?.[subject];
      if (!src || typeof src !== 'object') continue;
      dest.workshops = {
        completions: bounded(
          src.workshops?.completions,
          Number.MAX_SAFE_INTEGER,
        ),
        best: bounded(src.workshops?.best, 3),
      };
      dest.level = isLevel(src.level) ? src.level : null;
      dest.recommendation = isLevel(src.recommendation)
        ? src.recommendation
        : null;
      if (src.placement) {
        dest.placement = restoreRun(
          src.placement,
          diagnostics[mode][subject].length,
        );
        if (dest.placement.phase === 'result')
          dest.recommendation = recommend(dest.placement.answers);
      }
      for (const id of LEVELS) {
        const source = src.levels?.[id],
          target = dest.levels[id],
          lessons = band(mode, subject, id);
        if (!source || !Array.isArray(source.best)) continue;
        let open = 0;
        for (let i = 0; i < lessons.length && i <= open; i++) {
          target.best[i] = bounded(source.best[i], lessons[i].questions.length);
          if (target.best[i] >= needed(lessons[i].questions))
            open = Math.min(i + 1, lessons.length - 1);
        }
        target.index = bounded(source.index, open);
        target.run = restoreRun(
          source.run,
          lessons[target.index].questions.length,
        );
      }
    }
  return state;
}
export function academyTrack(state, mode, subject) {
  if (!modes.includes(mode) || !SUBJECTS.includes(subject)) return null;
  return state?.tracks?.[mode]?.[subject] || null;
}
export function selectLevel(state, mode, subject, level) {
  const track = academyTrack(state, mode, subject);
  if (!track || !isLevel(level)) return false;
  track.level = level;
  track.placement = null;
  return true;
}
export function startPlacement(state, mode, subject) {
  const track = academyTrack(state, mode, subject);
  if (!track) return false;
  if (!track.placement || track.placement.phase === 'result')
    track.placement = freshRun();
  return true;
}
function active(track, mode, subject) {
  if (track.placement)
    return { run: track.placement, questions: diagnostics[mode][subject] };
  if (!track.level) return {};
  const record = track.levels[track.level];
  const entry = band(mode, subject, track.level)[record.index];
  return { record, run: record.run, entry, questions: entry.questions };
}
function recommend(answers) {
  // Easier questions come in pairs first. Stronger-tier evidence helps absorb an early slip.
  const [basic, intermediate, advanced] = [0, 2, 4].map(
    (i) => answers.slice(i, i + 2).filter(Boolean).length,
  );
  if (basic >= 1 && intermediate === 2 && advanced >= 1) return 'expert';
  if (basic === 2 || basic + intermediate + advanced >= 3)
    return 'intermediate';
  return 'beginner';
}
function numericValue(value) {
  const text = String(value)
    .trim()
    .replace(/^\$\s*/, '')
    .replace(/%$/, '')
    .trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
const choiceId = (index) => 'choice-' + index;
export function answerAcademy(state, mode, subject, value) {
  const track = academyTrack(state, mode, subject);
  if (!track || (typeof value !== 'string' && typeof value !== 'number'))
    return false;
  const { run, questions } = active(track, mode, subject);
  if (run?.phase !== 'question') return false;
  const q = questions[run.answers.length];
  let correct;
  if (q.kind === 'choice') {
    const index = q.options.findIndex((_, i) => choiceId(i) === value);
    if (index < 0) return false;
    correct = index === q.solution;
  } else {
    const n = numericValue(value);
    if (n === null) return false;
    correct = n === q.solution;
  }
  run.answers.push(correct);
  run.phase = 'feedback';
  return true;
}
const countCorrect = (answers) => answers.filter(Boolean).length;
export function nextAcademy(state, mode, subject) {
  const track = academyTrack(state, mode, subject);
  if (!track) return false;
  const { run, questions, record } = active(track, mode, subject);
  if (!run) return false;
  if (run.phase === 'feedback') {
    if (run.answers.length < questions.length) {
      run.phase = 'question';
      return true;
    }
    run.phase = 'result';
    if (track.placement) track.recommendation = recommend(run.answers);
    else
      record.best[record.index] = Math.max(
        record.best[record.index],
        countCorrect(run.answers),
      );
    return true;
  }
  if (run.phase !== 'result' || track.placement) return false;
  if (countCorrect(run.answers) >= needed(questions)) {
    if (record.index + 1 < record.best.length) record.index++;
    else if (track.level !== 'expert') {
      return selectLevel(
        state,
        mode,
        subject,
        LEVELS[LEVELS.indexOf(track.level) + 1],
      );
    } else record.index = 0;
  }
  record.run = freshRun();
  return true;
}

export function academyView(state, mode, subject) {
  const track = academyTrack(state, mode, subject);
  if (!track) return null;
  const levels = LEVELS.map((id) => {
    const content = band(mode, subject, id);
    const lessons = content.map((l, i) => ({
      id: id + '-' + (i + 1),
      title: l.title,
      intro: l.intro,
      mastered: track.levels[id].best[i] >= needed(l.questions),
      best: track.levels[id].best[i],
      possible: l.questions.length,
      unlocked:
        i === 0 ||
        track.levels[id].best[i - 1] >= needed(content[i - 1].questions),
    }));
    return {
      id,
      title: titleCase(id),
      completed: lessons.filter((l) => l.mastered).length,
      total: lessons.length,
      lessons,
    };
  });
  const { run, entry, record, questions = [] } = active(track, mode, subject);
  const placement = Boolean(track.placement);
  const kind = !run
    ? 'welcome'
    : run.phase === 'result'
      ? placement
        ? 'recommendation'
        : 'result'
      : run.phase === 'feedback'
        ? 'feedback'
        : placement
          ? 'placement'
          : 'exercise';
  const step = run
    ? Math.min(
        questions.length - 1,
        run.answers.length - (run.phase === 'feedback' ? 1 : 0),
      )
    : 0;
  const q = questions[step];
  const question =
    q && run.phase !== 'result'
      ? {
          id:
            (placement ? 'placement' : track.level + '-' + record.index) +
            '-' +
            step,
          kind: q.kind,
          prompt: q.prompt,
          inputMode: q.kind === 'input' ? 'decimal' : null,
          choices: (q.options || []).map((label, i) => ({
            id: choiceId(i),
            label,
          })),
        }
      : null;
  const correct = run ? countCorrect(run.answers) : 0;
  const level = levels.find((l) => l.id === track.level);
  return {
    mode,
    subject,
    level: track.level,
    levels,
    kind,
    placement,
    question,
    recommendation: track.recommendation,
    lessonIndex: record?.index ?? 0,
    lessonCount: level?.total ?? 0,
    lessonTitle: entry?.title || (placement ? 'Placement check' : ''),
    lessonIntro: entry?.intro || '',
    lessonHint: entry?.hint || '',
    step,
    stepCount: questions.length,
    correct,
    answered: run?.answers.length || 0,
    points: levels.reduce(
      (sum, l) => sum + l.lessons.reduce((n, s) => n + s.best, 0),
      0,
    ),
    completed: levels.reduce((sum, l) => sum + l.completed, 0),
    total: levels.reduce((sum, l) => sum + l.total, 0),
    levelCompleted: Boolean(level && level.completed === level.total),
    courseCompleted: levels.every((l) => l.completed === l.total),
    passed: kind === 'result' && correct >= needed(questions),
    feedback:
      kind === 'feedback'
        ? { correct: run.answers.at(-1), explanation: q.explanation }
        : null,
  };
}

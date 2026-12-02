--ワタポン
--Watapon
--Learn Retro edison version: added from the Deck to the hand by a card effect (Graceful Charity or Upstart Goblin draws, Painful Choice), it can Special Summon itself (Edison rulings archive for Watapon); the trigger is handed to the player, since the core won't activate a single trigger from the hand.
local s,id=GetID()
function s.initial_effect(c)
	--special summon (Edison: through a player-level trigger, see s.handreg)
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e1:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e1:SetCode(EVENT_TO_HAND)
	e1:SetOperation(s.handreg)
	c:RegisterEffect(e1)
end
function s.handreg(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if (r&REASON_EFFECT)==0 or not c:IsLocation(LOCATION_HAND) or not c:IsPreviousLocation(LOCATION_DECK) then return end
	local p=c:GetControler()
	if not c:IsPreviousControler(p) then return end
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_SPECIAL_SUMMON)
	e1:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_O)
	e1:SetProperty(EFFECT_FLAG_DELAY)
	e1:SetCode(EVENT_CUSTOM+id)
	e1:SetCondition(function(ce,ctp,ceg) return ceg:IsContains(c) end)
	e1:SetTarget(s.target)
	e1:SetOperation(function(ce,...) ce:Reset() s.operation(ce,...) end)
	e1:SetReset(RESET_PHASE|PHASE_END)
	Duel.RegisterEffect(e1,p)
	Duel.RaiseEvent(c,EVENT_CUSTOM+id,re,r,rp,p,0)
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	local c=e:GetHandler()
	if chk==0 then return c:IsLocation(LOCATION_HAND) and Duel.GetLocationCount(tp,LOCATION_MZONE)>0
		and c:IsCanBeSpecialSummoned(e,0,tp,false,false) end
	Duel.SetOperationInfo(0,CATEGORY_SPECIAL_SUMMON,c,1,0,0)
end
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if not c:IsLocation(LOCATION_HAND) then return end
	Duel.SpecialSummon(c,0,tp,tp,false,false,POS_FACEUP)
end
